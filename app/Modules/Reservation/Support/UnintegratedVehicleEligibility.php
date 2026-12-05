<?php

namespace App\Modules\Reservation\Support;

use App\Shared\Support\Contracts\VehicleEligibility;
use Carbon\CarbonInterface;

/**
 * PLACEHOLDER sampai modul Fleet/Maintenance terintegrasi (decision log D-12).
 * Tidak boleh dipakai di production: tidak memeriksa status/maintenance kendaraan.
 */
class UnintegratedVehicleEligibility implements VehicleEligibility
{
    public function isRentable(int $vehicleId, CarbonInterface $start, CarbonInterface $end): bool
    {
        return true;
    }
}
