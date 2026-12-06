<?php

namespace App\Modules\Fleet\Listeners;

use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Exceptions\FleetException;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Services\ChangeVehicleStatus;
use App\Modules\Maintenance\Enums\WorkOrderStatus;
use App\Modules\Maintenance\Events\MaintenanceWorkOrderStatusChanged;
use App\Shared\Support\Contracts\MaintenanceBlockChecker;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;

/**
 * Sinkronisasi status kendaraan (Fleet) dengan work order Maintenance (Shalom) — PR-002 3.3.
 *
 * - Work order dibuka / dikerjakan  -> kendaraan Available/Booked menjadi Maintenance.
 * - Work order verified lolos inspeksi -> kondisi Baik, kendaraan kembali Available
 *   (bila tidak ada blokir maintenance lain).
 * - Work order dibatalkan            -> kendaraan kembali Available bila tidak ada blokir lain & layak.
 * - Kendaraan yang sedang Rented tidak diubah (dilepas lewat CompleteRental).
 * - Odometer kendaraan ikut diperbarui dari odometer_at_service bila lebih besar.
 */
class SyncVehicleStatusFromMaintenance
{
    public function __construct(
        private ChangeVehicleStatus $changeStatus,
        private MaintenanceBlockChecker $maintenance,
    ) {}

    public function handle(MaintenanceWorkOrderStatusChanged $event): void
    {
        $wo = $event->workOrder;
        $vehicle = Vehicle::query()->find($wo->vehicle_id);

        // Work order bisa merujuk kendaraan yang belum/tidak terdaftar di Fleet.
        if ($vehicle === null) {
            return;
        }

        $this->syncOdometer($vehicle, $wo->odometer_at_service);

        try {
            match ($event->newStatus) {
                WorkOrderStatus::Open->value, WorkOrderStatus::InProgress->value => $this->toMaintenance($vehicle, $wo),
                WorkOrderStatus::Verified->value => $wo->inspection_passed ? $this->release($vehicle, $wo, repaired: true) : null,
                WorkOrderStatus::Cancelled->value => $this->release($vehicle, $wo, repaired: false),
                default => null,
            };
        } catch (FleetException $e) {
            // Sinkronisasi tidak boleh menggagalkan alur Maintenance; cukup dicatat.
            Log::warning('Sinkronisasi status kendaraan dari maintenance dilewati.', [
                'vehicle_id' => $vehicle->id, 'work_order' => $wo->work_order_number, 'reason' => $e->getMessage(),
            ]);
        }
    }

    private function toMaintenance(Vehicle $vehicle, $wo): void
    {
        if (in_array($vehicle->status, [VehicleStatus::Available, VehicleStatus::Booked], true)) {
            $this->changeStatus->handle(
                $vehicle, VehicleStatus::Maintenance,
                "Work order {$wo->work_order_number}: {$wo->title}",
                Auth::id(), $wo,
            );
        }
    }

    private function release(Vehicle $vehicle, $wo, bool $repaired): void
    {
        $vehicle->refresh();

        if ($vehicle->status !== VehicleStatus::Maintenance || $this->maintenance->isVehicleBlocked($vehicle->id)) {
            return;
        }

        if ($repaired && $vehicle->condition !== VehicleCondition::Good) {
            $vehicle->fill(['condition' => VehicleCondition::Good])->save();
        }

        if (! $vehicle->condition->isRoadworthy()) {
            return;
        }

        $this->changeStatus->handle(
            $vehicle, VehicleStatus::Available,
            $repaired ? "Work order {$wo->work_order_number} lolos verifikasi" : "Work order {$wo->work_order_number} dibatalkan",
            $wo->verified_by ?? Auth::id(), $wo,
        );
    }

    private function syncOdometer(Vehicle $vehicle, mixed $odometerAtService): void
    {
        if ($odometerAtService !== null && (int) floor((float) $odometerAtService) > $vehicle->odometer_km) {
            $vehicle->fill(['odometer_km' => (int) floor((float) $odometerAtService)])->save();
        }
    }
}
