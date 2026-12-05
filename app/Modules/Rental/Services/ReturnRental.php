<?php

namespace App\Modules\Rental\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Rental\Enums\ChargeType;
use App\Modules\Rental\Enums\DamageSeverity;
use App\Modules\Rental\Enums\InspectionType;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Exceptions\RentalException;
use App\Modules\Rental\Models\RentalTransaction;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/**
 * Return (PR-004): mencatat waktu pengembalian, kilometer akhir, kondisi, kerusakan,
 * biaya tambahan/denda, dan hasil inspeksi. Rental menjadi Returned (belum Completed).
 * Kendaraan tetap Rented sampai rental diselesaikan lewat CompleteRental.
 */
class ReturnRental
{
    public function __construct(
        private AuditLogger $audit,
        private RentalPhotoStorage $photos,
    ) {}

    /**
     * @param  array{
     *     odometer_km: int,
     *     condition: VehicleCondition|string,
     *     fuel_level_percent?: int|null,
     *     checklist?: array<string, bool>|null,
     *     notes?: string|null,
     *     return_branch_id?: int|null,
     *     photos?: list<UploadedFile>,
     *     damages?: list<array{severity: string, part?: string|null, description: string, estimated_cost?: numeric|null, photos?: list<UploadedFile>, charge?: bool}>,
     *     charges?: list<array{type: string, description: string, amount: numeric}>,
     * }  $data
     */
    public function handle(RentalTransaction $rental, array $data, int $actorId): RentalTransaction
    {
        $condition = $data['condition'] instanceof VehicleCondition
            ? $data['condition']
            : VehicleCondition::from($data['condition']);

        return DB::transaction(function () use ($rental, $data, $condition, $actorId) {
            $rental = RentalTransaction::query()->whereKey($rental->id)->lockForUpdate()->firstOrFail();

            if ($rental->status !== RentalStatus::Active) {
                throw RentalException::notActive();
            }

            $endKm = (int) $data['odometer_km'];
            if ($endKm < $rental->start_odometer_km) {
                throw RentalException::endOdometerBelowStart($rental->start_odometer_km);
            }

            $rental->forceFill([
                'status' => RentalStatus::Returned,
                'returned_at' => now(),
                'returned_by' => $actorId,
                'end_odometer_km' => $endKm,
                'return_branch_id' => $data['return_branch_id'] ?? $rental->return_branch_id ?? $rental->branch_id,
            ])->save();

            $inspection = $rental->inspections()->create([
                'type' => InspectionType::Return,
                'inspected_at' => now(),
                'inspected_by' => $actorId,
                'odometer_km' => $endKm,
                'fuel_level_percent' => $data['fuel_level_percent'] ?? null,
                'condition' => $condition,
                'checklist' => $data['checklist'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);
            $this->photos->store($inspection, $data['photos'] ?? [], $actorId);

            // Kondisi akhir kendaraan = yang terburuk antara hasil inspeksi dan kerusakan yang dilaporkan.
            $finalCondition = $condition;

            foreach ($data['damages'] ?? [] as $damage) {
                $severity = DamageSeverity::from($damage['severity']);
                $report = $rental->damageReports()->create([
                    'rental_inspection_id' => $inspection->id,
                    'vehicle_id' => $rental->vehicle_id,
                    'severity' => $severity,
                    'part' => $damage['part'] ?? null,
                    'description' => $damage['description'],
                    'estimated_cost' => $damage['estimated_cost'] ?? null,
                    'reported_by' => $actorId,
                    'reported_at' => now(),
                ]);
                $this->photos->store($report, $damage['photos'] ?? [], $actorId);

                if (($damage['charge'] ?? false) && ($damage['estimated_cost'] ?? 0) > 0) {
                    $rental->charges()->create([
                        'rental_damage_report_id' => $report->id,
                        'type' => ChargeType::Damage,
                        'description' => 'Kerusakan '.($damage['part'] ?? '').': '.$damage['description'],
                        'amount' => $damage['estimated_cost'],
                        'created_by' => $actorId,
                    ]);
                }

                $finalCondition = $this->worse($finalCondition, $severity->vehicleCondition());
            }

            foreach ($data['charges'] ?? [] as $charge) {
                $rental->charges()->create([
                    'type' => ChargeType::from($charge['type']),
                    'description' => $charge['description'],
                    'amount' => $charge['amount'],
                    'created_by' => $actorId,
                ]);
            }

            $vehicle = Vehicle::withTrashed()->whereKey($rental->vehicle_id)->lockForUpdate()->firstOrFail();
            $vehicle->fill(['odometer_km' => max($endKm, $vehicle->odometer_km), 'condition' => $finalCondition])->save();

            $this->audit->record(
                'rental.return', 'rental', $rental,
                old: ['status' => RentalStatus::Active->value],
                new: [
                    'status' => RentalStatus::Returned->value,
                    'end_odometer_km' => $endKm,
                    'distance_km' => $rental->distanceKm(),
                    'condition' => $finalCondition->value,
                    'late' => $rental->isLate(),
                    'damages' => count($data['damages'] ?? []),
                    'total_charges' => $rental->totalCharges(),
                ],
                userId: $actorId, branchId: $rental->branch_id,
            );

            return $rental->refresh();
        });
    }

    private function worse(VehicleCondition $a, VehicleCondition $b): VehicleCondition
    {
        $rank = [VehicleCondition::Good->value => 0, VehicleCondition::MinorDamage->value => 1, VehicleCondition::MajorDamage->value => 2];

        return $rank[$b->value] > $rank[$a->value] ? $b : $a;
    }
}
