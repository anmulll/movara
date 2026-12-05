<?php

namespace App\Modules\Monitoring\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Monitoring\Enums\GpsDeviceStatus;
use App\Modules\Monitoring\Exceptions\MonitoringException;
use App\Modules\Monitoring\Models\GpsDevice;
use Illuminate\Support\Facades\DB;

class GpsDeviceService
{
    public function __construct(
        private readonly AuditLogger $audit,
    ) {}

    public function register(array $data, User $actor): GpsDevice
    {
        $provider = trim((string) $data['provider_code']);
        $uid = trim((string) $data['device_uid']);

        if (GpsDevice::query()->where('provider_code', $provider)->where('device_uid', $uid)->exists()) {
            throw new MonitoringException("Perangkat GPS {$provider}:{$uid} sudah terdaftar.");
        }

        return DB::transaction(function () use ($data, $provider, $uid, $actor) {
            $device = GpsDevice::create([
                'provider_code' => $provider,
                'device_uid' => $uid,
                'vehicle_id' => (int) $data['vehicle_id'],
                'branch_id' => (int) $data['branch_id'],
                'status' => GpsDeviceStatus::Active,
                'is_simulated' => (bool) ($data['is_simulated'] ?? false),
                'metadata_json' => $data['metadata_json'] ?? null,
            ]);

            $this->audit->record(
                action: 'monitoring.device.register',
                module: 'monitoring',
                subject: $device,
                old: null,
                new: $device->only(['provider_code', 'device_uid', 'vehicle_id', 'branch_id', 'is_simulated']),
                userId: $actor->id,
                branchId: $device->branch_id,
            );

            return $device;
        });
    }

    public function updateStatus(GpsDevice $device, GpsDeviceStatus $status, User $actor): GpsDevice
    {
        return DB::transaction(function () use ($device, $status, $actor) {
            $oldStatus = $device->status->value;
            $device->status = $status;
            $device->save();

            $this->audit->record(
                action: 'monitoring.device.status',
                module: 'monitoring',
                subject: $device,
                old: ['status' => $oldStatus],
                new: ['status' => $status->value],
                userId: $actor->id,
                branchId: $device->branch_id,
            );

            return $device;
        });
    }
}
