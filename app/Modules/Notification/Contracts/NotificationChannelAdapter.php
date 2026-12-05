<?php

namespace App\Modules\Notification\Contracts;

use App\Modules\Notification\Enums\NotificationChannel;
use App\Modules\Notification\Models\Notification;
use App\Modules\Notification\Support\DeliveryResult;

interface NotificationChannelAdapter
{
    public function channel(): NotificationChannel;

    public function isConfigured(): bool;

    public function send(Notification $notification): DeliveryResult;
}
