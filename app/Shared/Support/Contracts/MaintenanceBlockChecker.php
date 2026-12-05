<?php

namespace App\Shared\Support\Contracts;

/**
 * Kontrak pengecekan blokir kelayakan kendaraan dari modul Maintenance (owner: Shalom).
 * Digunakan oleh VehicleEligibility (BR-004, FR-MNT-007) agar kendaraan yang
 * due maintenance, dalam perbaikan, atau gagal inspeksi tidak dapat disewakan.
 */
interface MaintenanceBlockChecker
{
    public function isVehicleBlocked(int $vehicleId): bool;

    /** @return list<string> */
    public function blockingReasons(int $vehicleId): array;
}
