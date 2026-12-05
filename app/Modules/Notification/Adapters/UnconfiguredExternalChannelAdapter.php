<?php

namespace App\Modules\Notification\Adapters;

use App\Modules\Notification\Contracts\NotificationChannelAdapter;
use App\Modules\Notification\Enums\DeliveryStatus;
use App\Modules\Notification\Enums\NotificationChannel;
use App\Modules\Notification\Models\Notification;
use App\Modules\Notification\Support\DeliveryResult;

/**
 * Adapter placeholder untuk kanal eksternal (Email, SMS, WhatsApp, Push)
 * sampai provider resmi dipilih (OD-08). Tidak pernah mengklaim terkirim.
 */
class UnconfiguredExternalChannelAdapter implements NotificationChannelAdapter
{
    public function __construct(private readonly NotificationChannel $channel) {}

    public function channel(): NotificationChannel
    {
        return $this->channel;
    }

    public function isConfigured(): bool
    {
        return false;
    }

    public function send(Notification $notification): DeliveryResult
    {
        return new DeliveryResult(
            status: DeliveryStatus::Unconfigured,
            error: "Provider kanal {$this->channel->value} belum dikonfigurasi.",
        );
    }
}
