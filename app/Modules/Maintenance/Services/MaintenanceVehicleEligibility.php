<?php

namespace App\Modules\Maintenance\Services;

use App\Shared\Support\Contracts\MaintenanceBlockChecker;
use App\Shared\Support\Contracts\VehicleEligibility;
use Carbon\CarbonInterface;

/**
 * Implementasi VehicleEligibility yang menegakkan blokir maintenance (BR-004, FR-MNT-007).
 * Catatan: pemeriksaan status master kendaraan ('Available') dari modul Fleet (Yusuf)
 * akan digabungkan di kontrak ini setelah tabel vehicles tersedia.
 */
class MaintenanceVehicleEligibility implements VehicleEligibility
{
    public function __construct(
        private readonly MaintenanceBlockChecker $maintenanceBlock,
    ) {}

    public function isRentable(int $vehicleId, CarbonInterface $start, CarbonInterface $end): bool
    {
        return ! $this->maintenanceBlock->isVehicleBlocked($vehicleId);
    }
}
