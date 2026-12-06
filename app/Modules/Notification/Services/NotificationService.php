<?php

namespace App\Modules\Notification\Services;

use App\Models\User;
use App\Modules\Notification\Adapters\InAppChannelAdapter;
use App\Modules\Notification\Adapters\UnconfiguredExternalChannelAdapter;
use App\Modules\Notification\Contracts\NotificationChannelAdapter;
use App\Modules\Notification\Enums\DeliveryStatus;
use App\Modules\Notification\Enums\NotificationChannel;
use App\Modules\Notification\Enums\NotificationEventCode;
use App\Modules\Notification\Models\Notification;
use App\Modules\Notification\Models\NotificationDelivery;
use Illuminate\Support\Facades\DB;

class NotificationService
{
    /** @var array<string, NotificationChannelAdapter> */
    private array $adapters = [];

    public function __construct()
    {
        $this->registerAdapter(new InAppChannelAdapter());
        $this->registerAdapter(new UnconfiguredExternalChannelAdapter(NotificationChannel::Email));
        $this->registerAdapter(new UnconfiguredExternalChannelAdapter(NotificationChannel::Sms));
        $this->registerAdapter(new UnconfiguredExternalChannelAdapter(NotificationChannel::Whatsapp));
        $this->registerAdapter(new UnconfiguredExternalChannelAdapter(NotificationChannel::Push));
    }

    public function registerAdapter(NotificationChannelAdapter $adapter): void
    {
        $this->adapters[$adapter->channel()->value] = $adapter;
    }

    /**
     * @param list<NotificationChannel> $channels
     */
    public function send(
        int $recipientUserId,
        NotificationEventCode|string $eventCode,
        string $title,
        string $body,
        ?string $relatedType = null,
        ?int $relatedId = null,
        ?string $idempotencyKey = null,
        array $channels = [NotificationChannel::InApp],
    ): Notification {
        $code = $eventCode instanceof NotificationEventCode ? $eventCode->value : $eventCode;

        if ($idempotencyKey !== null) {
            $existing = Notification::query()->where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return $existing->load('deliveries');
            }
        }

        $notification = DB::transaction(function () use (
            $recipientUserId,
            $code,
            $idempotencyKey,
            $title,
            $body,
            $relatedType,
            $relatedId,
        ) {
            return Notification::create([
                'recipient_user_id' => $recipientUserId,
                'event_code' => $code,
                'idempotency_key' => $idempotencyKey,
                'title' => $title,
                'body' => $body,
                'related_type' => $relatedType,
                'related_id' => $relatedId,
            ]);
        });

        foreach ($channels as $channel) {
            $this->deliverThroughChannel($notification, $channel);
        }

        return $notification->load('deliveries');
    }

    public function markAsRead(Notification $notification): Notification
    {
        if ($notification->read_at === null) {
            $notification->read_at = now();
            $notification->save();
        }

        return $notification;
    }

    public function markAllAsRead(User $user): int
    {
        return Notification::query()
            ->where('recipient_user_id', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);
    }

    private function deliverThroughChannel(Notification $notification, NotificationChannel $channel): void
    {
        $delivery = NotificationDelivery::create([
            'notification_id' => $notification->id,
            'channel' => $channel->value,
            'status' => DeliveryStatus::Pending->value,
            'attempt_count' => 1,
        ]);

        $adapter = $this->adapters[$channel->value] ?? new UnconfiguredExternalChannelAdapter($channel);

        try {
            $result = $adapter->send($notification);

            $delivery->status = $result->status;
            $delivery->provider_message_id = $result->providerMessageId;
            $delivery->last_error = $result->error;
            $delivery->sent_at = $result->status === DeliveryStatus::Sent ? now() : null;
            $delivery->save();
        } catch (\Throwable $e) {
            // Kegagalan kanal eksternal tidak boleh menggagalkan transaksi bisnis utama (EXT-NTF-004).
            $delivery->status = DeliveryStatus::Failed;
            $delivery->last_error = mb_substr($e->getMessage(), 0, 1000);
            $delivery->save();
        }
    }
}
