<?php

namespace App\Modules\Monitoring\Services;

use App\Models\User;
use App\Modules\Monitoring\Models\GpsDevice;
use App\Modules\Monitoring\Models\VehicleLocation;
use Illuminate\Support\Collection;

class VehicleTrackingQueryService
{
    /**
     * Ambil snapshot posisi terakhir per kendaraan yang terhubung ke device GPS.
     * Data tanpa lokasi ditandai no_data; data melewati ambang freshness ditandai stale.
     */
    public function latestSnapshotsForUser(User $user, ?int $vehicleFilter = null): Collection
    {
        $staleMinutes = (int) config('monitoring.stale_minutes', 15);
        $staleThreshold = now()->subMinutes($staleMinutes);

        $devices = GpsDevice::query()
            ->visibleTo($user)
            ->with('branch')
            ->when($vehicleFilter !== null, fn ($q) => $q->where('vehicle_id', $vehicleFilter))
            ->orderBy('vehicle_id')
            ->get();

        return $devices->map(function (GpsDevice $device) use ($staleThreshold) {
            $latest = VehicleLocation::query()
                ->where('vehicle_id', $device->vehicle_id)
                ->orderByDesc('source_timestamp')
                ->orderByDesc('id')
                ->first();

            $isStale = $latest !== null && $latest->source_timestamp->lt($staleThreshold);

            return [
                'device_id' => $device->id,
                'vehicle_id' => $device->vehicle_id,
                'branch_id' => $device->branch_id,
                'branch_name' => $device->branch?->name,
                'provider_code' => $device->provider_code,
                'device_uid' => $device->device_uid,
                'device_status' => $device->status->value,
                'device_is_simulated' => $device->is_simulated,
                'last_seen_at' => $device->last_seen_at?->format('Y-m-d H:i:s'),
                'has_location' => $latest !== null,
                'latitude' => $latest?->latitude,
                'longitude' => $latest?->longitude,
                'speed' => $latest?->speed,
                'heading' => $latest?->heading,
                'source_timestamp' => $latest?->source_timestamp?->format('Y-m-d H:i:s'),
                'received_at' => $latest?->received_at?->format('Y-m-d H:i:s'),
                'is_stale' => $isStale,
                'is_simulated' => $latest ? $latest->is_simulated : $device->is_simulated,
                'freshness_status' => $latest === null ? 'no_data' : ($isStale ? 'stale' : 'actual'),
            ];
        });
    }
}
