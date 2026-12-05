<?php

namespace App\Modules\Fleet\Policies;

use App\Models\User;
use App\Modules\Fleet\Models\VehicleCategory;

/** Kategori berlaku lintas cabang, jadi tidak ada pengecekan cabang. */
class VehicleCategoryPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('fleet.view');
    }

    public function create(User $user): bool
    {
        return $user->can('fleet.manage-categories');
    }

    public function update(User $user, VehicleCategory $category): bool
    {
        return $user->can('fleet.manage-categories');
    }

    /** Kategori yang masih dipakai kendaraan tidak boleh dihapus. */
    public function delete(User $user, VehicleCategory $category): bool
    {
        return $user->can('fleet.manage-categories') && ! $category->vehicles()->withTrashed()->exists();
    }
}
