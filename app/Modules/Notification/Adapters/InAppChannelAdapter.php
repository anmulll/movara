<?php

namespace App\Modules\Notification\Adapters;

use App\Modules\Notification\Contracts\NotificationChannelAdapter;
use App\Modules\Notification\Enums\DeliveryStatus;
use App\Modules\Notification\Enums\NotificationChannel;
use App\Modules\Notification\Models\Notification;
use App\Modules\Notification\Support\DeliveryResult;

class InAppChannelAdapter implements NotificationChannelAdapter
{
    public function channel(): NotificationChannel
    {
        return NotificationChannel::InApp;
    }

    public function isConfigured(): bool
    {
        return true;
    }

    public function send(Notification $notification): DeliveryResult
    {
        return new DeliveryResult(
            status: DeliveryStatus::Sent,
            providerMessageId: 'in-app-'.$notification->id,
        );
    }
}
