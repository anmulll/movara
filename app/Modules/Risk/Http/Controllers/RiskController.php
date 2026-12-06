<?php

namespace App\Modules\Risk\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Identity\Models\Customer;
use App\Modules\Risk\Exceptions\RiskException;
use App\Modules\Risk\Models\RiskAssessment;
use App\Modules\Risk\Models\RiskRuleSet;
use App\Modules\Risk\Services\RiskEvaluator;
use App\Modules\Risk\Services\RiskReviewService;
use App\Modules\Risk\Services\RiskRuleService;
use App\Shared\Support\Contracts\RiskSignals;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class RiskController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user->can('risk.view') || $user->can('risk.review') || $user->can('risk.manage-rules'), 403);

        $assessments = RiskAssessment::query()
            ->with(['factors', 'reviews'])
            ->latest('assessed_at')
            ->limit(50)
            ->get()
            ->map(fn (RiskAssessment $a) => [
                'id' => $a->id,
                'customer_id' => $a->customer_id,
                'reservation_id' => $a->reservation_id,
                'score' => $a->score,
                'risk_level' => $a->risk_level,
                'action' => $a->action,
                'status' => $a->status,
                'assessed_at' => $a->assessed_at?->format('Y-m-d H:i'),
                'factors' => $a->factors->map(fn ($f) => [
                    'factor_code' => $f->factor_code,
                    'weight' => $f->weight,
                    'normalized_score' => $f->normalized_score,
                    'weighted_score' => $f->weighted_score,
                    'available' => (bool) ($f->raw_value_json['available'] ?? false),
                ])->all(),
                'reviews' => $a->reviews->map(fn ($rv) => [
                    'decision' => $rv->decision,
                    'reason' => $rv->reason,
                    'reviewed_at' => $rv->reviewed_at?->format('Y-m-d H:i'),
                ])->all(),
            ]);

        $ruleSets = RiskRuleSet::query()
            ->orderByDesc('version')
            ->get()
            ->map(fn (RiskRuleSet $r) => [
                'id' => $r->id,
                'code' => $r->code,
                'version' => $r->version,
                'is_active' => $r->is_active,
                'factors_json' => $r->factors_json,
                'thresholds_json' => $r->thresholds_json,
            ]);

        $customers = Customer::query()
            ->with('user:id,name,email')
            ->orderBy('id')
            ->limit(100)
            ->get()
            ->map(fn (Customer $c) => [
                'id' => $c->id,
                'label' => $c->user ? "#{$c->id} — {$c->user->name} ({$c->user->email})" : "Customer #{$c->id}",
            ])
            ->all();

        return Inertia::render('risk/index', [
            'assessments' => $assessments,
            'ruleSets' => $ruleSets,
            'customers' => $customers,
            'canReview' => $user->can('risk.review'),
            'canManageRules' => $user->can('risk.manage-rules'),
        ]);
    }

    public function approveRule(Request $request, RiskRuleSet $ruleSet, RiskRuleService $rules): RedirectResponse
    {
        abort_unless($request->user()->can('risk.manage-rules'), 403);

        try {
            $rules->approve($ruleSet, $request->user());
        } catch (RiskException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Risk rule {$ruleSet->code} v{$ruleSet->version} berhasil diaktifkan.");
    }

    public function simulate(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('risk.view') || $user->can('risk.review'), 403);

        $data = $request->validate([
            'customer_id' => ['required', 'integer', 'exists:customers,id'],
            'multiple_rental_pattern' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'identity_inconsistency' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'late_return_history' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'damage_history' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'suspicious_payment' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        $scores = array_filter([
            'multiple_rental_pattern' => $data['multiple_rental_pattern'] ?? null,
            'identity_inconsistency' => $data['identity_inconsistency'] ?? null,
            'late_return_history' => $data['late_return_history'] ?? null,
            'damage_history' => $data['damage_history'] ?? null,
            'suspicious_payment' => $data['suspicious_payment'] ?? null,
        ], fn ($v) => $v !== null && $v !== '');

        if ($scores !== []) {
            app()->bind(RiskSignals::class, fn () => new class($scores) implements RiskSignals
            {
                public function __construct(private array $s) {}

                public function normalizedScores(int $customerId, ?int $reservationId = null): array
                {
                    return $this->s;
                }
            });
        }

        try {
            $assessment = app(RiskEvaluator::class)->assess((int) $data['customer_id'], null, $user->id);
        } catch (RiskException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Simulasi Risk #{$assessment->id} selesai: Skor {$assessment->score} ({$assessment->risk_level} — {$assessment->status}).");
    }

    public function review(Request $request, RiskAssessment $assessment, RiskReviewService $reviews): RedirectResponse
    {
        abort_unless($request->user()->can('risk.review'), 403);

        $data = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'reason' => ['required', 'string', 'max:500'],
        ]);

        try {
            $reviews->review($assessment, $request->user(), $data['decision'], $data['reason']);
        } catch (RiskException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Review risiko #{$assessment->id} berhasil disimpan ({$data['decision']}).");
    }
}
