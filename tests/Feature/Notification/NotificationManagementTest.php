<?php

namespace Tests\Feature\Notification;

use App\Models\User;
use App\Modules\Notification\Contracts\NotificationChannelAdapter;
use App\Modules\Notification\Enums\DeliveryStatus;
use App\Modules\Notification\Enums\NotificationChannel;
use App\Modules\Notification\Enums\NotificationEventCode;
use App\Modules\Notification\Models\Notification;
use App\Modules\Notification\Services\NotificationService;
use App\Modules\Notification\Support\DeliveryResult;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NotificationManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_in_app_notification_and_idempotency(): void
    {
        $user = User::factory()->create();
        $service = app(NotificationService::class);

        $first = $service->send(
            recipientUserId: $user->id,
            eventCode: NotificationEventCode::BookingCreated,
            title: 'Booking Dibuat',
            body: 'Kode booking MVR-001 menunggu pembayaran.',
            relatedType: 'reservation',
            relatedId: 10,
            idempotencyKey: 'booking.created:10:user:'.$user->id,
        );

        $second = $service->send(
            recipientUserId: $user->id,
            eventCode: NotificationEventCode::BookingCreated,
            title: 'Booking Dibuat',
            body: 'Kode booking MVR-001 menunggu pembayaran.',
            relatedType: 'reservation',
            relatedId: 10,
            idempotencyKey: 'booking.created:10:user:'.$user->id,
        );

        $this->assertSame($first->id, $second->id);
        $this->assertSame(1, Notification::where('recipient_user_id', $user->id)->count());
        $this->assertDatabaseHas('notification_deliveries', [
            'notification_id' => $first->id,
            'channel' => NotificationChannel::InApp->value,
            'status' => DeliveryStatus::Sent->value,
        ]);
    }

    public function test_unconfigured_and_failing_external_channels_do_not_fail_caller(): void
    {
        $user = User::factory()->create();
        $service = app(NotificationService::class);

        $service->registerAdapter(new class implements NotificationChannelAdapter {
            public function channel(): NotificationChannel
            {
                return NotificationChannel::Whatsapp;
            }

            public function isConfigured(): bool
            {
                return true;
            }

            public function send(Notification $notification): DeliveryResult
            {
                throw new \RuntimeException('Provider timeout');
            }
        });

        $notification = $service->send(
            recipientUserId: $user->id,
            eventCode: NotificationEventCode::PaymentPaid,
            title: 'Pembayaran Berhasil',
            body: 'Pembayaran terverifikasi.',
            channels: [
                NotificationChannel::InApp,
                NotificationChannel::Email,
                NotificationChannel::Whatsapp,
            ],
        );

        $this->assertDatabaseHas('notification_deliveries', [
            'notification_id' => $notification->id,
            'channel' => NotificationChannel::InApp->value,
            'status' => DeliveryStatus::Sent->value,
        ]);
        $this->assertDatabaseHas('notification_deliveries', [
            'notification_id' => $notification->id,
            'channel' => NotificationChannel::Email->value,
            'status' => DeliveryStatus::Unconfigured->value,
        ]);
        $this->assertDatabaseHas('notification_deliveries', [
            'notification_id' => $notification->id,
            'channel' => NotificationChannel::Whatsapp->value,
            'status' => DeliveryStatus::Failed->value,
        ]);
    }

    public function test_user_can_view_and_mark_own_notifications_only(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $service = app(NotificationService::class);

        $notif = $service->send(
            recipientUserId: $owner->id,
            eventCode: NotificationEventCode::MaintenanceDue,
            title: 'Jadwal Maintenance',
            body: 'Kendaraan B 1234 ABC mendekati jadwal servis.',
        );

        $this->actingAs($owner)->get('/notifications')->assertOk();

        $this->actingAs($other)
            ->post("/notifications/{$notif->id}/read")
            ->assertForbidden();

        $this->actingAs($owner)
            ->post("/notifications/{$notif->id}/read")
            ->assertRedirect();

        $this->assertNotNull($notif->fresh()->read_at);

        $service->send($owner->id, NotificationEventCode::GeofenceExited, 'Geofence', 'Keluar area.');
        $this->actingAs($owner)->post('/notifications/read-all')->assertRedirect();

        $this->assertSame(0, Notification::where('recipient_user_id', $owner->id)->whereNull('read_at')->count());
    }
}
