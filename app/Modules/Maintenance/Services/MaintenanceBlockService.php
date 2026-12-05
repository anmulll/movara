<?php

namespace App\Modules\Maintenance\Services;

use App\Modules\Maintenance\Enums\ScheduleStatus;
use App\Modules\Maintenance\Enums\WorkOrderStatus;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Shared\Support\Contracts\MaintenanceBlockChecker;

class MaintenanceBlockService implements MaintenanceBlockChecker
{
    public function isVehicleBlocked(int $vehicleId): bool
    {
        return $this->blockingReasons($vehicleId) !== [];
    }

    /** @return list<string> */
    public function blockingReasons(int $vehicleId): array
    {
        $reasons = [];

        $blockingWorkOrders = MaintenanceWorkOrder::query()
            ->where('vehicle_id', $vehicleId)
            ->whereIn('status', [
                WorkOrderStatus::Open->value,
                WorkOrderStatus::InProgress->value,
                WorkOrderStatus::Completed->value,
            ])
            ->get(['work_order_number', 'status']);

        foreach ($blockingWorkOrders as $wo) {
            $reasons[] = "Work order {$wo->work_order_number} masih berstatus {$wo->status->value}.";
        }

        $latestVerified = MaintenanceWorkOrder::query()
            ->where('vehicle_id', $vehicleId)
            ->where('status', WorkOrderStatus::Verified->value)
            ->orderByDesc('verified_at')
            ->orderByDesc('id')
            ->first(['work_order_number', 'inspection_passed']);

        if ($latestVerified && $latestVerified->inspection_passed === false) {
            $reasons[] = "Work order {$latestVerified->work_order_number} gagal inspeksi kelayakan.";
        }

        $dueSchedules = MaintenanceSchedule::query()
            ->where('vehicle_id', $vehicleId)
            ->where('status', ScheduleStatus::Due->value)
            ->get(['id', 'maintenance_type']);

        foreach ($dueSchedules as $schedule) {
            $reasons[] = "Jadwal preventive #{$schedule->id} ({$schedule->maintenance_type}) sudah jatuh tempo (due).";
        }

        return $reasons;
    }
}
