<?php

namespace App\Modules\Fleet\Services;

use App\Modules\Fleet\Models\Vehicle;
use App\Shared\Support\Contracts\VehicleEligibility;
use Carbon\CarbonInterface;

/**
 * Implementasi nyata kontrak VehicleEligibility (BR-001, BR-004; menggantikan placeholder D-12).
 *
 * Hanya memeriksa KELAYAKAN kendaraan. Bentrok jadwal reservasi diperiksa
 * oleh AvailabilityService milik modul Reservation, jadi tidak diulang di sini.
 */
class FleetVehicleEligibility implements VehicleEligibility
{
    public function isRentable(int $vehicleId, CarbonInterface $start, CarbonInterface $end): bool
    {
        // Kendaraan yang dihapus (soft delete) otomatis tidak ditemukan.
        $vehicle = Vehicle::query()->find($vehicleId);

        if ($vehicle === null) {
            return false;
        }

        // Status Maintenance/Lost atau kondisi rusak berat.
        if (! $vehicle->isOperational()) {
            return false;
        }

        // Jadwal maintenance jatuh di dalam periode sewa.
        // OPEN: sumber final jadwal & block maintenance dari modul Maintenance (Shalom).
        if ($vehicle->next_maintenance_date !== null
            && $vehicle->next_maintenance_date->betweenIncluded($start->copy()->startOfDay(), $end->copy()->endOfDay())) {
            return false;
        }

        return true;
    }
}
