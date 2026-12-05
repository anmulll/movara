<?php

namespace App\Modules\Risk\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Risk\Exceptions\RiskException;
use App\Modules\Risk\Models\RiskAssessment;
use App\Modules\Risk\Models\RiskReview;
use Illuminate\Support\Facades\DB;

class RiskReviewService
{
    public function __construct(private AuditLogger $audit) {}

    public function review(RiskAssessment $assessment, User $reviewer, string $decision, string $reason): RiskReview
    {
        if (! $reviewer->can('risk.review')) {
            throw RiskException::notAuthorized();
        }
        if (trim($reason) === '') {
            throw RiskException::reasonRequired();
        }
        if (! in_array($decision, ['approve', 'reject'], true)) {
            throw RiskException::invalidRuleSet('keputusan harus approve atau reject');
        }

        return DB::transaction(function () use ($assessment, $reviewer, $decision, $reason) {
            $locked = RiskAssessment::query()->whereKey($assessment->id)->lockForUpdate()->firstOrFail();
            if ($locked->status !== 'pending_review') {
                throw RiskException::notPendingReview();
            }

            $review = RiskReview::create([
                'risk_assessment_id' => $locked->id, 'reviewed_by' => $reviewer->id,
                'decision' => $decision, 'reason' => $reason, 'reviewed_at' => now(),
            ]);
            $locked->update(['status' => $decision === 'approve' ? 'approved' : 'rejected']);

            $this->audit->record('risk.review', 'risk', $locked, old: ['status' => 'pending_review'], new: ['status' => $locked->status, 'decision' => $decision], userId: $reviewer->id);

            return $review;
        });
    }
}
