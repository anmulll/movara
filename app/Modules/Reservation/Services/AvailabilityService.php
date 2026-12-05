<?php

namespace App\Modules\Reservation\Services;

use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Contracts\VehicleEligibility;
use Carbon\CarbonInterface;

class AvailabilityService
{
    public function __construct(private VehicleEligibility $vehicles) {}

    /** FR-RES-004: tidak ada konflik reservasi dan kendaraan layak operasi. */
    public function isAvailable(int $vehicleId, CarbonInterface $start, CarbonInterface $end, ?int $ignoreReservationId = null): bool
    {
        return $this->vehicles->isRentable($vehicleId, $start, $end)
            && ! $this->hasConflict($vehicleId, $start, $end, $ignoreReservationId);
    }

    public function hasConflict(int $vehicleId, CarbonInterface $start, CarbonInterface $end, ?int $ignoreReservationId = null): bool
    {
        return Reservation::query()
            ->where('vehicle_id', $vehicleId)
            ->whereIn('status', config('reservation.blocking_statuses'))
            ->where(function ($q) {
                // hold yang sudah kedaluwarsa tidak memblokir
                $q->whereNull('hold_expires_at')->orWhere('hold_expires_at', '>', now());
            })
            ->where('start_at', '<', $end)
            ->where('end_at', '>', $start)
            ->when($ignoreReservationId, fn ($q) => $q->where('id', '!=', $ignoreReservationId))
            ->exists();
    }

    /** @param list<int> $vehicleIds @return list<int> */
    public function filterAvailable(array $vehicleIds, CarbonInterface $start, CarbonInterface $end): array
    {
        return array_values(array_filter(
            $vehicleIds,
            fn (int $id) => $this->isAvailable($id, $start, $end),
        ));
    }
}
