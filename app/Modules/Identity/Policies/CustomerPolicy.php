<?php

namespace App\Modules\Identity\Policies;

use App\Models\User;
use App\Modules\Identity\Models\Customer;

class CustomerPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('customer.view');
    }

    public function view(User $user, Customer $customer): bool
    {
        if ($user->can('customer.view')) {
            return true;
        }

        return $user->can('customer.view-own') && $customer->user_id === $user->id;
    }

    public function update(User $user, Customer $customer): bool
    {
        if ($user->can('customer.manage-status')) {
            return true;
        }

        return $user->can('customer.update-own') && $customer->user_id === $user->id;
    }

    public function verify(User $user, Customer $customer): bool
    {
        return $user->can('customer.verify');
    }

    public function manageMembership(User $user, Customer $customer): bool
    {
        return $user->can('customer.manage-membership');
    }

    public function manageStatus(User $user, Customer $customer): bool
    {
        return $user->can('customer.manage-status');
    }
}
