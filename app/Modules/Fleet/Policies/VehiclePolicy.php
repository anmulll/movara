<?php

namespace App\Modules\Fleet\Policies;

use App\Models\User;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;

class VehiclePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('fleet.view');
    }

    public function view(User $user, Vehicle $vehicle): bool
    {
        return $user->can('fleet.view') && $user->canAccessBranch($vehicle->branch_id);
    }

    /** Cabang tujuan kendaraan baru dicek terpisah di Form Request (branch_id harus cabang user). */
    public function create(User $user): bool
    {
        return $user->can('fleet.create');
    }

    public function update(User $user, Vehicle $vehicle): bool
    {
        return $user->can('fleet.update') && $user->canAccessBranch($vehicle->branch_id);
    }

    public function delete(User $user, Vehicle $vehicle): bool
    {
        return $user->can('fleet.delete') && $user->canAccessBranch($vehicle->branch_id);
    }

    /**
     * Ubah status manual. Booked & Rented TIDAK boleh diset manual:
     * keduanya hanya berasal dari alur reservation (Anmul) & rental (pickup/return).
     */
    public function changeStatus(User $user, Vehicle $vehicle, VehicleStatus $to): bool
    {
        if (! $user->canAccessBranch($vehicle->branch_id)) {
            return false;
        }

        if (in_array($to, [VehicleStatus::Booked, VehicleStatus::Rented], true)) {
            return false;
        }

        if ($user->can('fleet.change-status')) {
            return true;
        }

        // Teknisi: hanya boleh memasukkan ke Maintenance, atau mengembalikan dari Maintenance ke Available.
        return $user->can('fleet.set-maintenance')
            && ($to === VehicleStatus::Maintenance
                || ($vehicle->status === VehicleStatus::Maintenance && $to === VehicleStatus::Available));
    }
}
