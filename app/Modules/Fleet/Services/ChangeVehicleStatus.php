<?php

namespace App\Modules\Fleet\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Exceptions\FleetException;
use App\Modules\Fleet\Models\Vehicle;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * Satu-satunya pintu untuk mengubah status kendaraan (PR-002).
 * Menjamin: transisi valid, satu status aktif, histori tercatat, dan audit log.
 */
class ChangeVehicleStatus
{
    public function __construct(private AuditLogger $audit) {}

    /**
     * @param  Model|null  $source  Sumber perubahan, mis. RentalTransaction atau work order maintenance.
     */
    public function handle(
        Vehicle $vehicle,
        VehicleStatus $to,
        ?string $reason = null,
        ?int $actorId = null,
        ?Model $source = null,
    ): Vehicle {
        return DB::transaction(function () use ($vehicle, $to, $reason, $actorId, $source) {
            // Kunci baris agar dua proses tidak mengubah status kendaraan yang sama bersamaan.
            $locked = Vehicle::query()->whereKey($vehicle->id)->lockForUpdate()->firstOrFail();
            $from = $locked->status;

            if ($from === $to) {
                throw FleetException::sameStatus($to);
            }

            if (! $from->canTransitionTo($to)) {
                throw FleetException::invalidTransition($from, $to);
            }

            // Kendaraan rusak berat tidak boleh dijadikan tersedia/dipesan/disewa.
            if (in_array($to, [VehicleStatus::Available, VehicleStatus::Booked, VehicleStatus::Rented], true)
                && ! $locked->condition->isRoadworthy()) {
                throw FleetException::notRoadworthy();
            }

            $locked->forceFill(['status' => $to])->save();

            $locked->statusHistories()->create([
                'from_status' => $from,
                'to_status' => $to,
                'reason' => $reason,
                'source_type' => $source?->getMorphClass(),
                'source_id' => $source?->getKey(),
                'changed_by' => $actorId,
                'changed_at' => now(),
            ]);

            $this->audit->record(
                'fleet.vehicle.status_change', 'fleet', $locked,
                old: ['status' => $from->value], new: ['status' => $to->value, 'reason' => $reason],
                userId: $actorId, branchId: $locked->branch_id,
            );

            return $locked;
        });
    }
}
