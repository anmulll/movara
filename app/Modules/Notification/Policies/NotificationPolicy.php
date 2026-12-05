<?php

namespace App\Modules\Notification\Policies;

use App\Models\User;
use App\Modules\Notification\Models\Notification;

class NotificationPolicy
{
    public function view(User $user, Notification $notification): bool
    {
        return $notification->recipient_user_id === $user->id;
    }

    public function markAsRead(User $user, Notification $notification): bool
    {
        return $notification->recipient_user_id === $user->id;
    }
}
