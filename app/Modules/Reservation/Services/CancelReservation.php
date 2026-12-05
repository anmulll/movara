<?php

namespace App\Modules\Reservation\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Support\Facades\DB;

class CancelReservation
{
    public function __construct(private ReservationHistory $history, private AuditLogger $audit) {}

    public function handle(Reservation $reservation, ?string $reason, ?int $actorId = null): Reservation
    {
        return DB::transaction(function () use ($reservation, $reason, $actorId) {
            $locked = Reservation::query()->whereKey($reservation->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->status->value, config('reservation.cancellable_statuses'), true)) {
                throw ReservationException::notCancellable();
            }

            $old = $locked->status;
            $locked->update(['status' => ReservationStatus::Cancelled, 'cancelled_at' => now(), 'hold_expires_at' => null]);

            $this->history->record($locked, $old, ReservationStatus::Cancelled, $reason, $actorId);
            $this->audit->record(
                'reservation.cancel', 'reservation', $locked,
                old: ['status' => $old->value], new: ['status' => ReservationStatus::Cancelled->value],
                userId: $actorId, branchId: $locked->branch_id,
            );

            return $locked;
        });
    }
}
