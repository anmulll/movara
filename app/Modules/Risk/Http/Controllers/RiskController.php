<?php

namespace App\Modules\Risk\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Risk\Exceptions\RiskException;
use App\Modules\Risk\Models\RiskAssessment;
use App\Modules\Risk\Models\RiskRuleSet;
use App\Modules\Risk\Services\RiskReviewService;
use App\Modules\Risk\Services\RiskRuleService;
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

        return Inertia::render('risk/index', [
            'assessments' => $assessments,
            'ruleSets' => $ruleSets,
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
