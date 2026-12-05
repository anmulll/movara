<?php

namespace App\Modules\Reservation\Policies;

use App\Models\User;
use App\Modules\Reservation\Models\Reservation;

/**
 * Catatan: kepemilikan customer sementara memakai created_by (user yang membuat booking)
 * sampai kontrak user -> customer dari modul Identity tersedia (decision log D-13).
 */
class ReservationPolicy
{
    public function view(User $user, Reservation $reservation): bool
    {
        if ($user->can('reservation.view')) {
            return $user->canAccessBranch($reservation->branch_id);
        }

        return $user->can('reservation.view-own') && $reservation->created_by === $user->id;
    }

    public function create(User $user): bool
    {
        return $user->can('reservation.create');
    }

    public function cancel(User $user, Reservation $reservation): bool
    {
        if ($user->can('reservation.cancel')) {
            return $user->canAccessBranch($reservation->branch_id);
        }

        return $user->can('reservation.cancel-own') && $reservation->created_by === $user->id;
    }

    public function update(User $user, Reservation $reservation): bool
    {
        return $user->can('reservation.update') && $user->canAccessBranch($reservation->branch_id);
    }

    public function approve(User $user, Reservation $reservation): bool
    {
        return $user->can('reservation.approve') && $user->canAccessBranch($reservation->branch_id);
    }
}
