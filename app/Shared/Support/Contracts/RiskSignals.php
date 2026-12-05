<?php

namespace App\Shared\Support\Contracts;

/**
 * Sumber data faktor risiko dari modul lain (Rental, Customer, Billing).
 * Mengembalikan skor ternormalisasi 0..100 per factor_code; null/tidak ada = data belum tersedia.
 */
interface RiskSignals
{
    /** @return array<string, float|int|null> */
    public function normalizedScores(int $customerId, ?int $reservationId = null): array;
}
