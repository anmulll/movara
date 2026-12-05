<?php

namespace App\Modules\Rental\Policies;

use App\Models\User;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Models\Reservation;

class RentalTransactionPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('rental.view');
    }

    public function view(User $user, RentalTransaction $rental): bool
    {
        return $user->can('rental.view') && $this->inBranch($user, $rental);
    }

    /** Pickup dilakukan di cabang pickup reservation. Dipanggil: $user->can('pickup', [RentalTransaction::class, $reservation]). */
    public function pickup(User $user, Reservation $reservation): bool
    {
        return $user->can('rental.pickup') && $user->canAccessBranch($reservation->branch_id);
    }

    /** Return boleh dicatat di cabang pickup maupun cabang tujuan return. */
    public function return(User $user, RentalTransaction $rental): bool
    {
        return $user->can('rental.return')
            && $rental->status === RentalStatus::Active
            && $this->inBranch($user, $rental);
    }

    public function complete(User $user, RentalTransaction $rental): bool
    {
        return $user->can('rental.complete')
            && $rental->status === RentalStatus::Returned
            && $this->inBranch($user, $rental);
    }

    private function inBranch(User $user, RentalTransaction $rental): bool
    {
        return $user->canAccessBranch($rental->branch_id)
            || ($rental->return_branch_id !== null && $user->canAccessBranch($rental->return_branch_id));
    }
}
