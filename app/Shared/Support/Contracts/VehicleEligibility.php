<?php

namespace App\Shared\Support\Contracts;

use Carbon\CarbonInterface;

/** Kontrak dari modul Fleet/Maintenance (owner: Yusuf & Shalom). BR-001, BR-004. */
interface VehicleEligibility
{
    /** True bila kendaraan layak disewakan pada periode tersebut (status, maintenance, inspeksi). */
    public function isRentable(int $vehicleId, CarbonInterface $start, CarbonInterface $end): bool;
}
