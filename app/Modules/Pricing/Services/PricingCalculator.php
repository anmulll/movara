<?php

namespace App\Modules\Pricing\Services;

use App\Modules\Pricing\Exceptions\PricingException;
use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Pricing\Support\PriceBreakdown;
use App\Modules\Pricing\Support\PriceInput;

/**
 * Formula multiplicative_v1 (PR-007, usulan D-17):
 *   Subtotal = Base x Duration x Demand x Season x Risk
 *   Final    = Subtotal - Membership Discount + Additional Charges, dibulatkan ke rupiah ke atas.
 * Risk Multiplier hanya berlaku bila rule set mengaktifkannya (FR-PRC-007).
 */
class PricingCalculator
{
    public const FORMULA_MULTIPLICATIVE_V1 = 'multiplicative_v1';

    private const SCALE = 6;

    public function calculate(PriceInput $input, PricingRuleSet $rules): PriceBreakdown
    {
        if ($rules->formula_key !== self::FORMULA_MULTIPLICATIVE_V1) {
            throw PricingException::unsupportedFormula($rules->formula_key);
        }

        $cfg = $rules->config_json;
        $days = $this->durationDays($input);
        $baseAmount = bcmul($input->basePricePerDay, (string) $days, self::SCALE);
        $running = $baseAmount;
        $components = [$this->component('base_price', $input->basePricePerDay, '1', (string) $days, $baseAmount, ['duration_days' => $days])];

        foreach ([
            'demand' => (string) ($cfg['demand_multiplier'] ?? '1'),
            'season' => $this->seasonMultiplier($input, $cfg),
            'risk' => $this->riskMultiplier($input, $cfg),
        ] as $code => $multiplier) {
            $next = bcmul($running, $multiplier, self::SCALE);
            $components[] = $this->component("{$code}_multiplier", $running, $multiplier, '1', bcsub($next, $running, self::SCALE));
            $running = $next;
        }

        $subtotal = $running;
        $discount = bcmul($subtotal, $this->clampRate($input->membershipDiscountRate), self::SCALE);
        $components[] = $this->component('membership_discount', $subtotal, $input->membershipDiscountRate, '1', bcmul($discount, '-1', self::SCALE));

        $additional = '0';
        foreach ($input->additionalCharges as $code => $amount) {
            $components[] = $this->component("additional_charge:{$code}", $amount, '1', '1', $amount);
            $additional = bcadd($additional, $amount, self::SCALE);
        }

        $exact = bcadd(bcsub($subtotal, $discount, self::SCALE), $additional, self::SCALE);
        $total = $this->ceilRupiah($exact);

        // Komponen dibulatkan ke 2 desimal; selisih pembulatan dicatat agar jumlah komponen = total.
        $components = array_map(fn ($c) => [...$c, 'amount' => $this->round2($c['amount'])], $components);
        $sum = array_reduce($components, fn ($carry, $c) => bcadd($carry, $c['amount'], 2), '0.00');
        $components[] = $this->component('rounding', '0', '1', '1', bcsub($total, $sum, 2));
        $components[count($components) - 1]['amount'] = $this->round2($components[count($components) - 1]['amount']);

        return new PriceBreakdown($components, $this->round2($subtotal), $total.'.00');
    }

    public function durationDays(PriceInput $input): int
    {
        $minutes = max(0, $input->start->diffInMinutes($input->end, true));

        return max(1, (int) ceil($minutes / 1440));
    }

    private function seasonMultiplier(PriceInput $input, array $cfg): string
    {
        $day = $input->start->format('m-d');
        foreach ($cfg['season_multipliers'] ?? [] as $window) {
            [$from, $to] = [$window['from'], $window['to']];
            $inside = $from <= $to ? ($day >= $from && $day <= $to) : ($day >= $from || $day <= $to);
            if ($inside) {
                return (string) $window['multiplier'];
            }
        }

        return '1';
    }

    private function riskMultiplier(PriceInput $input, array $cfg): string
    {
        if (empty($cfg['risk_multiplier_enabled']) || $input->riskLevel === null) {
            return '1';
        }

        return (string) ($cfg['risk_multipliers'][$input->riskLevel] ?? '1');
    }

    private function clampRate(string $rate): string
    {
        if (bccomp($rate, '0', self::SCALE) < 0 || bccomp($rate, '1', self::SCALE) > 0) {
            throw PricingException::invalidConfig('diskon member harus antara 0 dan 1');
        }

        return $rate;
    }

    private function ceilRupiah(string $value): string
    {
        $int = bcadd($value, '0', 0); // truncate

        return bccomp($value, $int, self::SCALE) > 0 ? bcadd($int, '1', 0) : $int;
    }

    private function round2(string $value): string
    {
        // pembulatan setengah ke atas (menjauhi nol) ke 2 desimal
        $adj = bccomp($value, '0', self::SCALE) >= 0 ? '0.005' : '-0.005';

        return bcadd($value, $adj, 2);
    }

    private function component(string $code, string $base, string $multiplier, string $quantity, string $amount, array $meta = []): array
    {
        return ['code' => $code, 'base_amount' => $base, 'multiplier' => $multiplier, 'quantity' => $quantity, 'amount' => $amount, 'metadata' => $meta];
    }
}
