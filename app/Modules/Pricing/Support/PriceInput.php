<?php

namespace App\Modules\Pricing\Support;

use Carbon\CarbonInterface;

/** Semua nilai uang/rasio berupa string desimal agar presisi (bcmath). */
final class PriceInput
{
    /**
     * @param  string  $basePricePerDay  Harga dasar per satuan durasi (dari modul Fleet).
     * @param  string  $membershipDiscountRate  Rasio 0..1 (dari modul Customer), mis. '0.10'.
     * @param  array<string,string>  $additionalCharges  kode => nominal
     */
    public function __construct(
        public readonly string $basePricePerDay,
        public readonly CarbonInterface $start,
        public readonly CarbonInterface $end,
        public readonly string $membershipDiscountRate = '0',
        public readonly array $additionalCharges = [],
        public readonly ?string $riskLevel = null,
    ) {}
}
