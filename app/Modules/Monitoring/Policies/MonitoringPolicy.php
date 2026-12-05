<?php

namespace App\Modules\Monitoring\Policies;

use App\Models\User;
use App\Modules\Monitoring\Models\Geofence;
use App\Modules\Monitoring\Models\GpsDevice;

class MonitoringPolicy
{
    public function manageDevice(User $user, GpsDevice $device): bool
    {
        return $user->can('monitoring.manage-devices') && $user->canAccessBranch($device->branch_id);
    }

    public function manageGeofence(User $user, Geofence $geofence): bool
    {
        return $user->can('monitoring.manage-geofences') && $user->canAccessBranch($geofence->branch_id);
    }
}
