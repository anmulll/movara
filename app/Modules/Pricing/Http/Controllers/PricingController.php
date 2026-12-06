<?php

namespace App\Modules\Pricing\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Pricing\Exceptions\PricingException;
use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Pricing\Models\PromoVoucher;
use App\Modules\Pricing\Services\PricingCalculator;
use App\Modules\Pricing\Services\PricingRuleService;
use App\Modules\Pricing\Support\PriceInput;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PricingController extends Controller
{
    public function index(Request $request, PricingCalculator $calculator, PricingRuleService $ruleService): Response
    {
        $user = $request->user();
        abort_unless($user->can('pricing.view') || $user->can('pricing.manage-rules'), 403);

        $ruleSets = PricingRuleSet::query()
            ->orderByDesc('version')
            ->get()
            ->map(fn (PricingRuleSet $r) => [
                'id' => $r->id,
                'code' => $r->code,
                'version' => $r->version,
                'formula_key' => $r->formula_key,
                'is_active' => $r->is_active,
                'config_json' => $r->config_json,
                'approved_at' => $r->approved_at?->format('Y-m-d H:i'),
            ]);

        $activeRule = null;
        try {
            $activeRule = $ruleService->active();
        } catch (PricingException) {
            // Semua rule set masih draft (is_active = false)
        }

        $simulation = null;
        $simulationError = null;

        if ($request->filled('base_price') && $request->filled('days')) {
            if ($activeRule === null) {
                $simulationError = 'Belum ada aturan harga yang disahkan dan aktif (semua masih draft). Harga produksi tidak dapat dihitung.';
            } else {
                $validated = $request->validate([
                    'base_price' => ['required', 'numeric', 'min:1'],
                    'days' => ['required', 'integer', 'min:1', 'max:365'],
                    'discount_rate' => ['nullable', 'numeric', 'min:0', 'max:1'],
                    'extra_amount' => ['nullable', 'numeric', 'min:0'],
                    'risk_level' => ['nullable', 'in:LOW,MEDIUM,HIGH,CRITICAL'],
                ]);

                try {
                    $start = Carbon::now()->startOfDay();
                    $end = $start->copy()->addDays((int) $validated['days']);
                    $extras = isset($validated['extra_amount']) && (float) $validated['extra_amount'] > 0
                        ? ['biaya_tambahan' => (string) $validated['extra_amount']]
                        : [];

                    $breakdown = $calculator->calculate(
                        new PriceInput(
                            basePricePerDay: (string) $validated['base_price'],
                            start: $start,
                            end: $end,
                            membershipDiscountRate: (string) ($validated['discount_rate'] ?? '0'),
                            additionalCharges: $extras,
                            riskLevel: $validated['risk_level'] ?? null,
                        ),
                        $activeRule
                    );

                    $simulation = [
                        'subtotal' => $breakdown->subtotal,
                        'total' => $breakdown->total,
                        'currency' => $breakdown->currency,
                        'components' => $breakdown->components,
                    ];
                } catch (PricingException $e) {
                    $simulationError = $e->getMessage();
                }
            }
        }

        $vouchers = PromoVoucher::query()
            ->latest()
            ->get()
            ->map(fn (PromoVoucher $v) => [
                'id' => $v->id,
                'code' => $v->code,
                'name' => $v->name,
                'discount_type' => $v->discount_type,
                'discount_value' => (float) $v->discount_value,
                'min_days' => $v->min_days,
                'max_discount' => $v->max_discount !== null ? (float) $v->max_discount : null,
                'quota' => $v->quota,
                'used_count' => $v->used_count,
                'valid_until' => $v->valid_until?->format('Y-m-d'),
                'is_active' => $v->is_active,
            ]);

        return Inertia::render('pricing/index', [
            'ruleSets' => $ruleSets,
            'vouchers' => $vouchers,
            'hasActiveRule' => $activeRule !== null,
            'canManageRules' => $user->can('pricing.manage-rules'),
            'simulation' => $simulation,
            'simulationError' => $simulationError,
            'filters' => [
                'base_price' => $request->input('base_price', '500000'),
                'days' => $request->input('days', '3'),
                'discount_rate' => $request->input('discount_rate', '0'),
                'extra_amount' => $request->input('extra_amount', '0'),
                'risk_level' => $request->input('risk_level', ''),
            ],
        ]);
    }

    public function storeRule(Request $request, PricingRuleService $rules, AuditLogger $audit): RedirectResponse
    {
        abort_unless($request->user()->can('pricing.manage-rules'), 403);

        $data = $request->validate([
            'code' => ['required', 'string', 'max:50'],
            'demand_multiplier' => ['required', 'numeric', 'gt:0'],
            'season_from' => ['nullable', 'regex:/^\d{2}-\d{2}$/'],
            'season_to' => ['nullable', 'regex:/^\d{2}-\d{2}$/'],
            'season_multiplier' => ['nullable', 'numeric', 'gt:0'],
            'risk_multiplier_enabled' => ['boolean'],
        ]);

        $seasons = [];
        if (! empty($data['season_from']) && ! empty($data['season_to']) && ! empty($data['season_multiplier'])) {
            $seasons[] = [
                'from' => $data['season_from'],
                'to' => $data['season_to'],
                'multiplier' => (string) $data['season_multiplier'],
            ];
        }

        $nextVersion = ((int) PricingRuleSet::where('code', $data['code'])->max('version')) + 1;

        $ruleSet = new PricingRuleSet([
            'code' => $data['code'],
            'version' => $nextVersion,
            'formula_key' => PricingCalculator::FORMULA_MULTIPLICATIVE_V1,
            'config_json' => [
                'demand_multiplier' => (string) $data['demand_multiplier'],
                'season_multipliers' => $seasons,
                'risk_multiplier_enabled' => (bool) ($data['risk_multiplier_enabled'] ?? false),
                'risk_multipliers' => ['LOW' => '1.0000', 'MEDIUM' => '1.0000', 'HIGH' => '1.0000', 'CRITICAL' => '1.0000'],
            ],
            'is_active' => false,
        ]);

        try {
            $rules->validate($ruleSet);
        } catch (PricingException $e) {
            return back()->with('error', $e->getMessage());
        }

        $ruleSet->save();
        $audit->record('pricing.rule.create', 'pricing', $ruleSet, new: ['code' => $ruleSet->code, 'version' => $ruleSet->version], userId: $request->user()->id);

        return back()->with('success', "Draft rule {$ruleSet->code} v{$ruleSet->version} berhasil dibuat. Klik Aktifkan untuk memakai.");
    }

    public function approveRule(Request $request, PricingRuleSet $ruleSet, PricingRuleService $rules): RedirectResponse
    {
        abort_unless($request->user()->can('pricing.manage-rules'), 403);

        try {
            $rules->approve($ruleSet, $request->user());
        } catch (PricingException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Pricing rule {$ruleSet->code} v{$ruleSet->version} berhasil diaktifkan.");
    }
}
