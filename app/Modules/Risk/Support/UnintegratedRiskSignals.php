<?php

namespace App\Modules\Risk\Support;

use App\Shared\Support\Contracts\RiskSignals;

/** PLACEHOLDER (D-18): belum ada data dari modul lain. Faktor dicatat available=false. */
class UnintegratedRiskSignals implements RiskSignals
{
    public function normalizedScores(int $customerId, ?int $reservationId = null): array
    {
        return [];
    }
}
