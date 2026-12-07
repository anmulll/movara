<?php

namespace App\Modules\Pricing\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Pricing\Exceptions\PricingException;
use App\Modules\Pricing\Models\PricingRuleSet;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

class PricingRuleService
{
    public function __construct(private AuditLogger $audit) {}

    /** Aturan aktif pada waktu tertentu; tanpa itu harga tidak boleh dihitung. */
    public function active(?CarbonInterface $at = null): PricingRuleSet
    {
        $at ??= now();

        return PricingRuleSet::query()
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('effective_from')->orWhere('effective_from', '<=', $at))
            ->where(fn ($q) => $q->whereNull('effective_until')->orWhere('effective_until', '>', $at))
            ->orderByDesc('version')
            ->first() ?? throw PricingException::noApprovedRuleSet();
    }

    public function validate(PricingRuleSet $rules): void
    {
        if ($rules->formula_key !== PricingCalculator::FORMULA_MULTIPLICATIVE_V1) {
            throw PricingException::unsupportedFormula($rules->formula_key);
        }

        $cfg = $rules->config_json;
        $check = function (string $label, mixed $v) {
            if (! is_numeric($v) || bccomp((string) $v, '0', 6) <= 0) {
                throw PricingException::invalidConfig("$label harus > 0");
            }
        };
        $check('demand_multiplier', $cfg['demand_multiplier'] ?? '1');
        foreach ($cfg['season_multipliers'] ?? [] as $w) {
            $check('season multiplier', $w['multiplier'] ?? null);
        }
        foreach ($cfg['risk_multipliers'] ?? [] as $v) {
            $check('risk multiplier', $v);
        }
    }

    public function approve(PricingRuleSet $rules, User $approver): PricingRuleSet
    {
        if (! $approver->can('pricing.manage-rules')) {
            throw PricingException::notAuthorized();
        }

        $this->validate($rules);

        DB::transaction(function () use ($rules, $approver) {
            PricingRuleSet::query()
                ->where('id', '!=', $rules->id)
                ->where('is_active', true)
                ->update(['is_active' => false]);

            $rules->update(['is_active' => true, 'approved_by' => $approver->id, 'approved_at' => now()]);
        });

        $this->audit->record('pricing.rule.approve', 'pricing', $rules, new: ['version' => $rules->version, 'formula_key' => $rules->formula_key], userId: $approver->id);

        return $rules;
    }
}