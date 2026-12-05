<?php

namespace App\Modules\Reservation\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Models\ReservationChange;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/** FR-RES-009: pengajuan perubahan jadwal; availability diperiksa ulang saat diajukan dan saat disetujui. */
class RescheduleReservation
{
    public function __construct(
        private AvailabilityService $availability,
        private VehicleLock $lock,
        private AuditLogger $audit,
    ) {}

    public function request(Reservation $reservation, CarbonInterface $newStart, CarbonInterface $newEnd, ?string $reason, ?int $actorId = null): ReservationChange
    {
        if ($newEnd->lessThanOrEqualTo($newStart) || $newStart->lt(now()->subMinute())) {
            throw ReservationException::invalidPeriod();
        }

        if (! $this->availability->isAvailable($reservation->vehicle_id, $newStart, $newEnd, $reservation->id)) {
            throw ReservationException::vehicleUnavailable();
        }

        $change = ReservationChange::create([
            'reservation_id' => $reservation->id,
            'requested_by' => $actorId,
            'old_start_at' => $reservation->start_at,
            'old_end_at' => $reservation->end_at,
            'new_start_at' => $newStart,
            'new_end_at' => $newEnd,
            'status' => 'pending',
            'reason' => $reason,
        ]);

        $this->audit->record('reservation.reschedule.request', 'reservation', $reservation, userId: $actorId, branchId: $reservation->branch_id,
            new: ['change_id' => $change->id, 'new_start_at' => $newStart, 'new_end_at' => $newEnd]);

        return $change;
    }

    public function decide(ReservationChange $change, bool $approve, ?int $actorId = null): ReservationChange
    {
        return DB::transaction(function () use ($change, $approve, $actorId) {
            $locked = ReservationChange::query()->whereKey($change->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'pending') {
                throw ReservationException::changeNotPending();
            }

            $reservation = Reservation::findOrFail($locked->reservation_id);

            if ($approve) {
                $this->lock->run($reservation->vehicle_id, function () use ($locked, $reservation) {
                    if (! $this->availability->isAvailable($reservation->vehicle_id, $locked->new_start_at, $locked->new_end_at, $reservation->id)) {
                        throw ReservationException::vehicleUnavailable();
                    }
                    $reservation->update(['start_at' => $locked->new_start_at, 'end_at' => $locked->new_end_at]);
                });
            }

            $locked->update(['status' => $approve ? 'approved' : 'rejected', 'decided_by' => $actorId]);

            $this->audit->record(
                $approve ? 'reservation.reschedule.approve' : 'reservation.reschedule.reject',
                'reservation', $reservation, userId: $actorId, branchId: $reservation->branch_id,
                old: ['start_at' => $locked->old_start_at, 'end_at' => $locked->old_end_at],
                new: ['start_at' => $locked->new_start_at, 'end_at' => $locked->new_end_at],
            );

            return $locked;
        });
    }
}
