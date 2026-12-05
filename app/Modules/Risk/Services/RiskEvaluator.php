<?php

namespace App\Modules\Risk\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Risk\Models\RiskAssessment;
use App\Modules\Risk\Models\RiskAssessmentFactor;
use App\Modules\Risk\Models\RiskRuleSet;
use App\Shared\Support\Contracts\RiskSignals;
use Illuminate\Support\Facades\DB;

class RiskEvaluator
{
    public function __construct(
        private RiskRuleService $rules,
        private RiskSignals $signals,
        private AuditLogger $audit,
    ) {}

    public function assess(int $customerId, ?int $reservationId = null, ?int $actorId = null, ?RiskRuleSet $ruleSet = null): RiskAssessment
    {
        $ruleSet ??= $this->rules->active();
        $scores = $this->signals->normalizedScores($customerId, $reservationId);

        $weighted = [];
        $total = '0';
        foreach ($ruleSet->factors_json as $f) {
            $raw = $scores[$f['code']] ?? null;
            $normalized = $raw === null ? '0' : (string) max(0, min(100, $raw));
            $w = bcdiv(bcmul((string) $f['weight'], $normalized, 4), '100', 4);
            $total = bcadd($total, $w, 4);
            $weighted[] = [$f, $raw, $normalized, $w];
        }

        $score = (int) floor((float) bcadd($total, '0.5', 4)); // pembulatan setengah ke atas
        $score = max(0, min(100, $score));
        [$level, $action] = $this->classify($score, $ruleSet);
        $needsReview = in_array($level, ['HIGH', 'CRITICAL'], true);

        return DB::transaction(function () use ($customerId, $reservationId, $actorId, $ruleSet, $weighted, $score, $level, $action, $needsReview) {
            $a = RiskAssessment::create([
                'customer_id' => $customerId,
                'reservation_id' => $reservationId,
                'risk_rule_set_id' => $ruleSet->id,
                'assessed_by' => $actorId,
                'score' => $score,
                'risk_level' => $level,
                'action' => $action,
                'status' => $needsReview ? 'pending_review' : 'completed',
                'assessed_at' => now(),
            ]);

            foreach ($weighted as [$f, $raw, $normalized, $w]) {
                RiskAssessmentFactor::create([
                    'risk_assessment_id' => $a->id,
                    'factor_code' => $f['code'],
                    'weight' => $f['weight'],
                    'raw_value_json' => ['value' => $raw, 'available' => $raw !== null],
                    'normalized_score' => $normalized,
                    'weighted_score' => $w,
                ]);
            }

            $this->audit->record('risk.assess', 'risk', $a, new: ['score' => $score, 'level' => $level, 'action' => $action], userId: $actorId);

            return $a->load('factors');
        });
    }

    /** @return array{0:string,1:string} [level, action] */
    public function classify(int $score, RiskRuleSet $ruleSet): array
    {
        foreach ($ruleSet->thresholds_json as $t) {
            if ($score >= $t['min'] && $score <= $t['max']) {
                return [$t['level'], $t['action']];
            }
        }

        throw new \LogicException("Skor $score tidak masuk threshold mana pun.");
    }
}
