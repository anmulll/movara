<?php

namespace App\Modules\Maintenance\Policies;

use App\Models\User;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;

class MaintenancePolicy
{
    public function viewSchedule(User $user, MaintenanceSchedule $schedule): bool
    {
        return $user->can('maintenance.view') && $user->canAccessBranch($schedule->branch_id);
    }

    public function manageSchedule(User $user, MaintenanceSchedule $schedule): bool
    {
        return $user->can('maintenance.manage-schedules') && $user->canAccessBranch($schedule->branch_id);
    }

    public function viewWorkOrder(User $user, MaintenanceWorkOrder $workOrder): bool
    {
        return $user->can('maintenance.view') && $user->canAccessBranch($workOrder->branch_id);
    }

    public function manageWorkOrder(User $user, MaintenanceWorkOrder $workOrder): bool
    {
        return $user->can('maintenance.manage-work-orders') && $user->canAccessBranch($workOrder->branch_id);
    }

    public function executeWorkOrder(User $user, MaintenanceWorkOrder $workOrder): bool
    {
        if (! $user->canAccessBranch($workOrder->branch_id)) {
            return false;
        }

        if ($user->can('maintenance.manage-work-orders')) {
            return true;
        }

        if (! $user->can('maintenance.execute')) {
            return false;
        }

        return $workOrder->assigned_technician_id === null || $workOrder->assigned_technician_id === $user->id;
    }

    public function verifyWorkOrder(User $user, MaintenanceWorkOrder $workOrder): bool
    {
        return $user->can('maintenance.verify') && $user->canAccessBranch($workOrder->branch_id);
    }
}
