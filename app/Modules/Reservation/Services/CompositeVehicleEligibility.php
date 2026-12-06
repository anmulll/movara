<?php

namespace App\Modules\Reservation\Services;

use App\Modules\Fleet\Services\FleetVehicleEligibility;
use App\Modules\Maintenance\Services\MaintenanceVehicleEligibility;
use App\Shared\Support\Contracts\VehicleEligibility;
use Carbon\CarbonInterface;

/**
 * Menggabungkan kelayakan master Fleet (Yusuf) dan blokir Maintenance (Shalom).
 */
class CompositeVehicleEligibility implements VehicleEligibility
{
    public function __construct(
        private readonly FleetVehicleEligibility $fleet,
        private readonly MaintenanceVehicleEligibility $maintenance,
    ) {}

    public function isRentable(int $vehicleId, CarbonInterface $start, CarbonInterface $end): bool
    {
        return $this->fleet->isRentable($vehicleId, $start, $end)
            && $this->maintenance->isRentable($vehicleId, $start, $end);
    }
}
