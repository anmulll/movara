<?php

namespace App\Modules\Fleet\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use Illuminate\Support\Facades\DB;

/** Mendaftarkan kendaraan baru beserta histori status awal (Available) dan audit log. */
class RegisterVehicle
{
    public function __construct(private AuditLogger $audit) {}

    /** @param  array<string, mixed>  $data  Data yang sudah divalidasi. */
    public function handle(array $data, ?int $actorId = null): Vehicle
    {
        return DB::transaction(function () use ($data, $actorId) {
            $vehicle = Vehicle::create($data);

            $vehicle->statusHistories()->create([
                'from_status' => null,
                'to_status' => VehicleStatus::Available,
                'reason' => 'Kendaraan didaftarkan',
                'changed_by' => $actorId,
                'changed_at' => now(),
            ]);

            $this->audit->record(
                'fleet.vehicle.create', 'fleet', $vehicle,
                new: $vehicle->only(['vehicle_code', 'plate_number', 'branch_id', 'vehicle_category_id']),
                userId: $actorId, branchId: $vehicle->branch_id,
            );

            return $vehicle;
        });
    }
}
