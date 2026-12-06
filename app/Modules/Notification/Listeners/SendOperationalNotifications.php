<?php

namespace App\Modules\Notification\Listeners;

use App\Models\User;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Maintenance\Events\MaintenanceScheduleDue;
use App\Modules\Monitoring\Enums\GeofenceEventType;
use App\Modules\Monitoring\Events\GeofenceEventDetected;
use App\Modules\Notification\Enums\NotificationEventCode;
use App\Modules\Notification\Services\NotificationService;
use Spatie\Permission\Models\Role;

class SendOperationalNotifications
{
    public function __construct(
        private readonly NotificationService $notifications,
    ) {}

    public function handleMaintenanceDue(MaintenanceScheduleDue $event): void
    {
        $schedule = $event->schedule;
        $roleNames = $this->existingRoleNames([
            RoleName::AdminRental->value,
            RoleName::ManagerCabang->value,
            RoleName::Teknisi->value,
        ]);

        if ($roleNames === []) {
            return;
        }

        $recipients = User::query()
            ->where('status', 'active')
            ->whereHas('branches', fn ($q) => $q->where('branches.id', $schedule->branch_id))
            ->role($roleNames)
            ->get(['id']);

        foreach ($recipients as $user) {
            $this->notifications->send(
                recipientUserId: $user->id,
                eventCode: NotificationEventCode::MaintenanceDue,
                title: "Jadwal Maintenance Jatuh Tempo (#{$schedule->vehicle_id})",
                body: "{$schedule->maintenance_type} perlu segera ditindaklanjuti ({$event->triggerReason}).",
                relatedType: $schedule::class,
                relatedId: $schedule->id,
                idempotencyKey: "maintenance_due_{$schedule->id}_{$user->id}",
            );
        }
    }

    public function handleGeofenceDetected(GeofenceEventDetected $event): void
    {
        $geofenceEvent = $event->event;
        $eventType = $geofenceEvent->event_type instanceof GeofenceEventType
            ? $geofenceEvent->event_type->value
            : (string) $geofenceEvent->event_type;

        if ($eventType !== GeofenceEventType::Exited->value) {
            return;
        }

        $branchRoles = $this->existingRoleNames([
            RoleName::AdminRental->value,
            RoleName::ManagerCabang->value,
        ]);
        $ownerRoles = $this->existingRoleNames([RoleName::Owner->value]);

        $branchRecipientIds = $branchRoles === []
            ? collect()
            : User::query()
                ->where('status', 'active')
                ->whereHas('branches', fn ($q) => $q->where('branches.id', $geofenceEvent->branch_id))
                ->role($branchRoles)
                ->pluck('id');

        $ownerRecipientIds = $ownerRoles === []
            ? collect()
            : User::query()
                ->where('status', 'active')
                ->role($ownerRoles)
                ->pluck('id');

        $recipientIds = $branchRecipientIds->merge($ownerRecipientIds)->unique()->values();

        foreach ($recipientIds as $userId) {
            $this->notifications->send(
                recipientUserId: (int) $userId,
                eventCode: NotificationEventCode::GeofenceExited,
                title: "Peringatan Geofence: Kendaraan #{$geofenceEvent->vehicle_id} Keluar Area",
                body: "Kendaraan terdeteksi keluar batas geofence pada {$geofenceEvent->detected_at?->toDateTimeString()}.",
                relatedType: $geofenceEvent::class,
                relatedId: $geofenceEvent->id,
                idempotencyKey: "geofence_exited_{$geofenceEvent->id}_{$userId}",
            );
        }
    }

    /** @param  list<string>  $candidates
     * @return list<string>
     */
    private function existingRoleNames(array $candidates): array
    {
        return Role::query()
            ->whereIn('name', $candidates)
            ->pluck('name')
            ->all();
    }
}
