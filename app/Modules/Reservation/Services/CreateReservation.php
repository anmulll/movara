<?php

namespace App\Modules\Reservation\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Contracts\CustomerEligibility;
use Carbon\CarbonInterface;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CreateReservation
{
    public function __construct(
        private AvailabilityService $availability,
        private VehicleLock $lock,
        private CustomerEligibility $customers,
        private AuditLogger $audit,
        private ReservationHistory $history,
    ) {}

    public function handle(
        int $customerId,
        int $vehicleId,
        int $pickupBranchId,
        ?int $returnBranchId,
        CarbonInterface $start,
        CarbonInterface $end,
        ?int $actorId = null,
    ): Reservation {
        if ($end->lessThanOrEqualTo($start) || $start->lt(now()->subMinute())) {
            throw ReservationException::invalidPeriod();
        }

        if (! $this->customers->isEligible($customerId)) {
            throw ReservationException::customerNotEligible();
        }

        return DB::transaction(fn () => $this->lock->run($vehicleId, function () use (
            $customerId, $vehicleId, $pickupBranchId, $returnBranchId, $start, $end, $actorId
        ) {
            if (! $this->availability->isAvailable($vehicleId, $start, $end)) {
                throw ReservationException::vehicleUnavailable();
            }

            $reservation = $this->persist(
                $customerId, $vehicleId, $pickupBranchId, $returnBranchId, $start, $end, $actorId
            );

            $this->history->record($reservation, null, ReservationStatus::PendingPayment, 'Booking dibuat', $actorId);
            $this->audit->record(
                'reservation.create', 'reservation', $reservation,
                new: $reservation->only(['booking_code', 'customer_id', 'vehicle_id', 'start_at', 'end_at', 'status']),
                userId: $actorId, branchId: $pickupBranchId,
            );

            return $reservation;
        }));
    }

    private function persist(int $customerId, int $vehicleId, int $pickupBranchId, ?int $returnBranchId, CarbonInterface $start, CarbonInterface $end, ?int $actorId): Reservation
    {
        for ($i = 0; $i < 5; $i++) {
            try {
                return Reservation::create([
                    'booking_code' => 'MVR-'.now()->format('ymd').'-'.Str::upper(Str::random(6)),
                    'customer_id' => $customerId,
                    'vehicle_id' => $vehicleId,
                    'branch_id' => $pickupBranchId,
                    'return_branch_id' => $returnBranchId ?? $pickupBranchId,
                    'created_by' => $actorId,
                    'start_at' => $start,
                    'end_at' => $end,
                    'status' => ReservationStatus::PendingPayment,
                    'hold_expires_at' => now()->addMinutes((int) config('reservation.hold_minutes')),
                ]);
            } catch (UniqueConstraintViolationException) {
                // kode booking bentrok: coba lagi dengan kode baru
            }
        }

        throw new \RuntimeException('Gagal membuat kode booking unik.');
    }
}
