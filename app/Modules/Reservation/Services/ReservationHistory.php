<?php

namespace App\Modules\Reservation\Services;

use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Models\ReservationStatusHistory;

class ReservationHistory
{
    public function record(Reservation $reservation, ?ReservationStatus $old, ReservationStatus $new, ?string $reason, ?int $actorId): void
    {
        ReservationStatusHistory::create([
            'reservation_id' => $reservation->id,
            'old_status' => $old?->value,
            'new_status' => $new->value,
            'reason' => $reason,
            'changed_by' => $actorId,
            'changed_at' => now(),
        ]);
    }
}
