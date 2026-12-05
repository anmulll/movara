<?php

namespace App\Modules\Rental\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Services\ChangeVehicleStatus;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Exceptions\RentalException;
use App\Modules\Rental\Models\RentalTransaction;
use Illuminate\Support\Facades\DB;

/**
 * Menyelesaikan rental (PR-004). Hanya bila kendaraan sudah dikembalikan & diinspeksi.
 * Melepas kendaraan: Available bila layak, Maintenance bila rusak berat.
 */
class CompleteRental
{
    public function __construct(
        private AuditLogger $audit,
        private ChangeVehicleStatus $changeVehicleStatus,
    ) {}

    public function handle(RentalTransaction $rental, int $actorId, ?string $notes = null): RentalTransaction
    {
        return DB::transaction(function () use ($rental, $actorId, $notes) {
            $rental = RentalTransaction::query()->whereKey($rental->id)->lockForUpdate()->firstOrFail();

            if ($rental->status !== RentalStatus::Returned || ! $rental->returnInspection()->exists()) {
                throw RentalException::notReturned();
            }

            $rental->forceFill([
                'status' => RentalStatus::Completed,
                'completed_at' => now(),
                'completed_by' => $actorId,
                'open_vehicle_id' => null,
                'notes' => trim(($rental->notes ? $rental->notes."\n" : '').($notes ?? '')) ?: null,
            ])->save();

            $vehicle = Vehicle::withTrashed()->whereKey($rental->vehicle_id)->firstOrFail();
            $next = $vehicle->condition->isRoadworthy() ? VehicleStatus::Available : VehicleStatus::Maintenance;
            $reason = $next === VehicleStatus::Available
                ? "Rental {$rental->rental_code} selesai"
                : "Rental {$rental->rental_code} selesai - kendaraan rusak berat, perlu perbaikan";

            if ($vehicle->status !== $next) {
                $this->changeVehicleStatus->handle($vehicle, $next, $reason, $actorId, $rental);
            }

            $this->audit->record(
                'rental.complete', 'rental', $rental,
                old: ['status' => RentalStatus::Returned->value],
                new: ['status' => RentalStatus::Completed->value, 'vehicle_status' => $next->value, 'total_charges' => $rental->totalCharges()],
                userId: $actorId, branchId: $rental->branch_id,
            );

            return $rental;
        });
    }
}
