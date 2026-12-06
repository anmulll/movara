<?php

namespace App\Modules\Monitoring\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Monitoring\Adapters\GenericJsonGpsAdapter;
use App\Modules\Monitoring\Contracts\GpsPayloadAdapter;
use App\Modules\Monitoring\Enums\GpsDeviceStatus;
use App\Modules\Monitoring\Exceptions\MonitoringException;
use App\Modules\Monitoring\Models\GpsDevice;
use App\Modules\Monitoring\Models\VehicleLocation;
use Illuminate\Support\Facades\DB;

class GpsIngestionService
{
    public function __construct(
        private readonly GeofenceService $geofences,
        private readonly AuditLogger $audit,
    ) {}

    public function ingest(
        array $rawPayload,
        bool $isSimulated = false,
        ?GpsPayloadAdapter $adapter = null,
    ): VehicleLocation {
        $resolvedAdapter = $adapter ?? new GenericJsonGpsAdapter;
        $normalized = $resolvedAdapter->parse($rawPayload, $isSimulated);

        $device = GpsDevice::query()
            ->where('provider_code', $normalized->providerCode)
            ->where('device_uid', $normalized->deviceUid)
            ->first();

        if (! $device) {
            $this->audit->record(
                action: 'monitoring.gps.unknown_device',
                module: 'monitoring',
                subject: null,
                old: null,
                new: [
                    'provider_code' => $normalized->providerCode,
                    'device_uid' => $normalized->deviceUid,
                ],
            );
            throw new MonitoringException("Perangkat GPS {$normalized->providerCode}:{$normalized->deviceUid} tidak dikenal.");
        }

        if ($device->status !== GpsDeviceStatus::Active) {
            throw new MonitoringException("Perangkat GPS {$device->device_uid} berstatus {$device->status->value} dan tidak dapat menerima lokasi.");
        }

        return DB::transaction(function () use ($device, $normalized) {
            $existing = VehicleLocation::query()
                ->where('gps_device_id', $device->id)
                ->where('payload_hash', $normalized->payloadHash)
                ->first();

            if ($existing) {
                return $existing;
            }

            $previousLocation = VehicleLocation::query()
                ->where('vehicle_id', $device->vehicle_id)
                ->orderByDesc('source_timestamp')
                ->orderByDesc('id')
                ->first();

            $location = VehicleLocation::create([
                'vehicle_id' => $device->vehicle_id,
                'gps_device_id' => $device->id,
                'branch_id' => $device->branch_id,
                'latitude' => $normalized->latitude,
                'longitude' => $normalized->longitude,
                'speed' => $normalized->speed,
                'heading' => $normalized->heading,
                'source_timestamp' => $normalized->sourceTimestamp,
                'received_at' => now(),
                'is_simulated' => $normalized->isSimulated || $device->is_simulated,
                'payload_hash' => $normalized->payloadHash,
            ]);

            if ($device->last_seen_at === null || $normalized->sourceTimestamp->greaterThan($device->last_seen_at)) {
                $device->last_seen_at = $normalized->sourceTimestamp;
                $device->save();
            }

            // Evaluasi geofence hanya jika titik ini bukan data historis yang lebih lama dari posisi terakhir
            if ($previousLocation === null || $normalized->sourceTimestamp->greaterThanOrEqualTo($previousLocation->source_timestamp)) {
                $this->geofences->evaluateLocation($location, $previousLocation);
            }

            return $location;
        });
    }
}
