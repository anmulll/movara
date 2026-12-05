<?php

namespace App\Modules\Identity\Policies;

use App\Models\User;
use App\Modules\Identity\Models\CustomerDocument;

class CustomerDocumentPolicy
{
    public function view(User $user, CustomerDocument $document): bool
    {
        if ($user->can('customer.view') || $user->can('customer.verify')) {
            return true;
        }

        return $user->can('customer.view-own')
            && $document->customer?->user_id === $user->id;
    }

    public function verify(User $user, CustomerDocument $document): bool
    {
        return $user->can('customer.verify');
    }
}
