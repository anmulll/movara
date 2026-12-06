<?php

namespace App\Modules\Monitoring\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Monitoring\Enums\GeofenceEventType;
use App\Modules\Monitoring\Events\GeofenceEventDetected;
use App\Modules\Monitoring\Models\Geofence;
use App\Modules\Monitoring\Models\GeofenceEvent;
use App\Modules\Monitoring\Models\VehicleLocation;
use Illuminate\Support\Facades\DB;

class GeofenceService
{
    public function __construct(
        private readonly GeofenceGeometryService $geometry,
        private readonly AuditLogger $audit,
    ) {}

    public function create(array $data, User $actor): Geofence
    {
        $geojson = $this->geometry->validateGeoJson($data['geometry_geojson']);

        return DB::transaction(function () use ($data, $geojson, $actor) {
            $geofence = Geofence::create([
                'branch_id' => (int) $data['branch_id'],
                'name' => trim((string) $data['name']),
                'description' => $data['description'] ?? null,
                'geometry_geojson' => $geojson,
                'is_active' => (bool) ($data['is_active'] ?? true),
                'created_by' => $actor->id,
            ]);

            $this->audit->record(
                action: 'monitoring.geofence.create',
                module: 'monitoring',
                subject: $geofence,
                old: null,
                new: $geofence->only(['branch_id', 'name', 'is_active']),
                userId: $actor->id,
                branchId: $geofence->branch_id,
            );

            return $geofence;
        });
    }

    public function toggleActive(Geofence $geofence, bool $isActive, User $actor): Geofence
    {
        return DB::transaction(function () use ($geofence, $isActive, $actor) {
            $old = $geofence->is_active;
            $geofence->is_active = $isActive;
            $geofence->save();

            $this->audit->record(
                action: 'monitoring.geofence.toggle',
                module: 'monitoring',
                subject: $geofence,
                old: ['is_active' => $old],
                new: ['is_active' => $isActive],
                userId: $actor->id,
                branchId: $geofence->branch_id,
            );

            return $geofence;
        });
    }

    /**
     * Evaluasi transisi masuk/keluar geofence tanpa event duplikat berturut-turut.
     *
     * @return list<GeofenceEvent>
     */
    public function evaluateLocation(VehicleLocation $location, ?VehicleLocation $previousLocation): array
    {
        $geofences = Geofence::query()
            ->where('branch_id', $location->branch_id)
            ->where('is_active', true)
            ->get();

        $events = [];

        foreach ($geofences as $geofence) {
            $currentlyInside = $this->geometry->containsPoint(
                $geofence->geometry_geojson,
                (float) $location->latitude,
                (float) $location->longitude,
            );

            $lastEvent = GeofenceEvent::query()
                ->where('vehicle_id', $location->vehicle_id)
                ->where('geofence_id', $geofence->id)
                ->orderByDesc('detected_at')
                ->orderByDesc('id')
                ->first();

            $eventType = null;

            if ($previousLocation === null) {
                if ($currentlyInside && $lastEvent?->event_type !== GeofenceEventType::Entered) {
                    $eventType = GeofenceEventType::Entered;
                }
            } else {
                $previouslyInside = $this->geometry->containsPoint(
                    $geofence->geometry_geojson,
                    (float) $previousLocation->latitude,
                    (float) $previousLocation->longitude,
                );

                if ($previouslyInside && ! $currentlyInside && $lastEvent?->event_type !== GeofenceEventType::Exited) {
                    $eventType = GeofenceEventType::Exited;
                } elseif (! $previouslyInside && $currentlyInside && $lastEvent?->event_type !== GeofenceEventType::Entered) {
                    $eventType = GeofenceEventType::Entered;
                }
            }

            if ($eventType === null) {
                continue;
            }

            $event = GeofenceEvent::create([
                'vehicle_id' => $location->vehicle_id,
                'branch_id' => $location->branch_id,
                'geofence_id' => $geofence->id,
                'vehicle_location_id' => $location->id,
                'event_type' => $eventType,
                'latitude' => $location->latitude,
                'longitude' => $location->longitude,
                'detected_at' => $location->source_timestamp,
                'is_simulated' => $location->is_simulated,
            ]);

            $events[] = $event;

            DB::afterCommit(fn () => GeofenceEventDetected::dispatch($event->fresh()));
        }

        return $events;
    }
}
