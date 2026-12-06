<?php

namespace Database\Seeders;

use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Risk\Models\RiskRuleSet;
use Illuminate\Database\Seeder;

/** Rule set default v1 yang disahkan PM (D-16, D-17). */
class PricingRiskDraftSeeder extends Seeder
{
    public function run(): void
    {
        PricingRuleSet::updateOrCreate(['code' => 'default', 'version' => 1], [
            'formula_key' => 'multiplicative_v1',
            'config_json' => [
                'demand_multiplier' => '1.0000',
                'season_multipliers' => [],
                'risk_multiplier_enabled' => false,
                'risk_multipliers' => ['LOW' => '1.0000', 'MEDIUM' => '1.0000', 'HIGH' => '1.0000', 'CRITICAL' => '1.0000'],
            ],
            'is_active' => true,
            'approved_at' => now(),
        ]);

        RiskRuleSet::updateOrCreate(['code' => 'default', 'version' => 1], [
            'factors_json' => [
                ['code' => 'multiple_rental_pattern', 'weight' => 25],
                ['code' => 'identity_inconsistency', 'weight' => 30],
                ['code' => 'late_return_history', 'weight' => 15],
                ['code' => 'damage_history', 'weight' => 15],
                ['code' => 'suspicious_payment', 'weight' => 15],
            ],
            'thresholds_json' => [
                ['level' => 'LOW', 'min' => 0, 'max' => 30, 'action' => 'proceed'],
                ['level' => 'MEDIUM', 'min' => 31, 'max' => 60, 'action' => 'additional_verification'],
                ['level' => 'HIGH', 'min' => 61, 'max' => 80, 'action' => 'manual_review'],
                ['level' => 'CRITICAL', 'min' => 81, 'max' => 100, 'action' => 'transaction_hold'],
            ],
            'is_active' => true,
            'approved_at' => now(),
        ]);
    }
}