<?php

namespace App\Modules\Pricing\Services;

use App\Modules\Pricing\Models\PromoVoucher;
use App\Modules\Reservation\Exceptions\ReservationException;

class PromoVoucherService
{
    /**
     * Validasi voucher dan hitung nominal potongan dalam IDR.
     *
     * @return array{voucher: PromoVoucher, discount_amount: float}
     */
    public function evaluate(string $rawCode, int $durationDays, float $baseTotal): array
    {
        $code = strtoupper(trim($rawCode));
        $voucher = PromoVoucher::query()->where('code', $code)->first();

        if (! $voucher || ! $voucher->is_active) {
            throw new ReservationException('Kode promo tidak ditemukan atau sudah tidak aktif.');
        }

        $now = now();
        if ($voucher->valid_from !== null && $now->lt($voucher->valid_from)) {
            throw new ReservationException('Kode promo belum berlaku untuk tanggal saat ini.');
        }

        if ($voucher->valid_until !== null && $now->gt($voucher->valid_until)) {
            throw new ReservationException('Kode promo sudah melewati masa berlaku.');
        }

        if ($voucher->quota !== null && $voucher->used_count >= $voucher->quota) {
            throw new ReservationException('Kuota penggunaan kode promo ini sudah habis.');
        }

        if ($durationDays < $voucher->min_days) {
            throw new ReservationException("Kode promo ini membutuhkan minimal durasi sewa {$voucher->min_days} hari.");
        }

        $discount = $voucher->discount_type === 'percent'
            ? round($baseTotal * ((float) $voucher->discount_value / 100))
            : (float) $voucher->discount_value;

        if ($voucher->max_discount !== null && $discount > (float) $voucher->max_discount) {
            $discount = (float) $voucher->max_discount;
        }

        $discount = max(0, min($discount, $baseTotal));

        return [
            'voucher' => $voucher,
            'discount_amount' => $discount,
        ];
    }
}
