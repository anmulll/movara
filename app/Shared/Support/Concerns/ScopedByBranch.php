<?php

namespace App\Shared\Support\Concerns;

use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

/**
 * Untuk model yang memiliki kolom branch_id. Membatasi query ke cabang
 * yang dapat diakses user (Owner = semua cabang).
 */
trait ScopedByBranch
{
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        $ids = $user->accessibleBranchIds();

        return $ids === null ? $query : $query->whereIn($query->qualifyColumn('branch_id'), $ids);
    }
}
