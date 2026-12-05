<?php

namespace App\Modules\Pricing\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Pricing\Exceptions\PricingException;
use App\Modules\Pricing\Models\PricingRuleSet;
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

        return Inertia::render('pricing/index', [
            'ruleSets' => $ruleSets,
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
