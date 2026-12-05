<?php

namespace App\Modules\Risk\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Risk\Exceptions\RiskException;
use App\Modules\Risk\Models\RiskRuleSet;

class RiskRuleService
{
    public function __construct(private AuditLogger $audit) {}

    public function active(): RiskRuleSet
    {
        return RiskRuleSet::query()
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', now()))
            ->where(fn ($q) => $q->whereNull('effective_until')->orWhere('effective_until', '>', now()))
            ->orderByDesc('version')
            ->first() ?? throw RiskException::noApprovedRuleSet();
    }

    /** Bobot harus berjumlah tepat 100 dan threshold harus menutup 0..100 tanpa celah/tumpang tindih. */
    public function validate(RiskRuleSet $rules): void
    {
        $codes = array_column($rules->factors_json, 'code');
        if ($codes === [] || count($codes) !== count(array_unique($codes))) {
            throw RiskException::invalidRuleSet('kode faktor kosong atau duplikat');
        }

        $sum = '0';
        foreach ($rules->factors_json as $f) {
            if (! isset($f['weight']) || ! is_numeric($f['weight']) || bccomp((string) $f['weight'], '0', 2) < 0) {
                throw RiskException::invalidRuleSet('bobot faktor tidak valid');
            }
            $sum = bcadd($sum, (string) $f['weight'], 2);
        }
        if (bccomp($sum, '100', 2) !== 0) {
            throw RiskException::invalidRuleSet("total bobot harus 100, saat ini $sum");
        }

        $expectedMin = 0;
        foreach ($rules->thresholds_json as $t) {
            if ($t['min'] !== $expectedMin || $t['max'] < $t['min']) {
                throw RiskException::invalidRuleSet('threshold harus berurutan tanpa celah');
            }
            $expectedMin = $t['max'] + 1;
        }
        if ($expectedMin !== 101) {
            throw RiskException::invalidRuleSet('threshold harus menutup 0 sampai 100');
        }
    }

    public function approve(RiskRuleSet $rules, User $approver): RiskRuleSet
    {
        if (! $approver->can('risk.manage-rules')) {
            throw RiskException::notAuthorized();
        }

        $this->validate($rules);
        $rules->update(['is_active' => true, 'approved_by' => $approver->id, 'approved_at' => now()]);
        $this->audit->record('risk.rule.approve', 'risk', $rules, new: ['version' => $rules->version], userId: $approver->id);

        return $rules;
    }
}
