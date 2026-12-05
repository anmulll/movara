<?php

namespace App\Modules\Rental\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Services\ChangeVehicleStatus;
use App\Modules\Rental\Enums\InspectionType;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Exceptions\RentalException;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Contracts\CustomerEligibility;
use App\Shared\Support\Contracts\MaintenanceBlockChecker;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Pickup (PR-004): mengubah reservation Confirmed menjadi transaksi rental Active.
 * Mencatat waktu, petugas, kendaraan, kondisi, kilometer awal, dan foto dokumentasi.
 */
class StartRental
{
    public function __construct(
        private AuditLogger $audit,
        private ChangeVehicleStatus $changeVehicleStatus,
        private RentalPhotoStorage $photos,
        private CustomerEligibility $customers,
        private MaintenanceBlockChecker $maintenance,
    ) {}

    /**
     * @param  array{odometer_km: int, condition: VehicleCondition|string, fuel_level_percent?: int|null,
     *               checklist?: array<string, bool>|null, notes?: string|null, photos?: list<UploadedFile>}  $data
     */
    public function handle(Reservation $reservation, array $data, int $actorId): RentalTransaction
    {
        $condition = $data['condition'] instanceof VehicleCondition
            ? $data['condition']
            : VehicleCondition::from($data['condition']);

        try {
            return DB::transaction(function () use ($reservation, $data, $condition, $actorId) {
                $reservation = Reservation::query()->whereKey($reservation->id)->lockForUpdate()->firstOrFail();

                if ($reservation->status !== ReservationStatus::Confirmed) {
                    throw RentalException::reservationNotConfirmed();
                }

                if (RentalTransaction::query()->where('reservation_id', $reservation->id)->exists()) {
                    throw RentalException::alreadyPickedUp();
                }

                if (now()->greaterThanOrEqualTo($reservation->end_at)) {
                    throw RentalException::reservationEnded();
                }

                if (! $this->customers->isEligible((int) $reservation->customer_id)) {
                    throw RentalException::customerNotEligible();
                }

                $vehicle = Vehicle::query()->whereKey($reservation->vehicle_id)->lockForUpdate()->first();
                $this->assertVehicleCanBePickedUp($vehicle, $condition);

                if ((int) $data['odometer_km'] < $vehicle->odometer_km) {
                    throw RentalException::odometerDecreased($vehicle->odometer_km);
                }

                $rental = RentalTransaction::create([
                    'rental_code' => $this->generateCode(),
                    'reservation_id' => $reservation->id,
                    'vehicle_id' => $vehicle->id,
                    'customer_id' => $reservation->customer_id,
                    'branch_id' => $reservation->branch_id,
                    'return_branch_id' => $reservation->return_branch_id,
                    'status' => RentalStatus::Active,
                    'open_vehicle_id' => $vehicle->id,
                    'scheduled_start_at' => $reservation->start_at,
                    'scheduled_end_at' => $reservation->end_at,
                    'picked_up_at' => now(),
                    'picked_up_by' => $actorId,
                    'start_odometer_km' => (int) $data['odometer_km'],
                    'notes' => $data['notes'] ?? null,
                ]);

                $inspection = $rental->inspections()->create([
                    'type' => InspectionType::Pickup,
                    'inspected_at' => now(),
                    'inspected_by' => $actorId,
                    'odometer_km' => (int) $data['odometer_km'],
                    'fuel_level_percent' => $data['fuel_level_percent'] ?? null,
                    'condition' => $condition,
                    'checklist' => $data['checklist'] ?? null,
                    'notes' => $data['notes'] ?? null,
                ]);

                $this->photos->store($inspection, $data['photos'] ?? [], $actorId);

                $vehicle->fill(['odometer_km' => (int) $data['odometer_km'], 'condition' => $condition])->save();

                // Fleet mewajibkan Available -> Booked -> Rented, agar histori status tetap utuh.
                if ($vehicle->status === VehicleStatus::Available) {
                    $this->changeVehicleStatus->handle($vehicle, VehicleStatus::Booked, "Reservasi {$reservation->booking_code} dikonfirmasi", $actorId, $reservation);
                }
                $this->changeVehicleStatus->handle($vehicle, VehicleStatus::Rented, "Pickup {$rental->rental_code}", $actorId, $rental);

                $this->audit->record(
                    'rental.pickup', 'rental', $rental,
                    new: [
                        'rental_code' => $rental->rental_code,
                        'reservation_id' => $reservation->id,
                        'vehicle_id' => $vehicle->id,
                        'start_odometer_km' => $rental->start_odometer_km,
                        'condition' => $condition->value,
                    ],
                    userId: $actorId, branchId: $rental->branch_id,
                );

                return $rental;
            });
        } catch (UniqueConstraintViolationException) {
            // Penjaga terakhir dari database (open_vehicle_id / reservation_id UNIQUE) saat dua pickup bersamaan.
            throw RentalException::vehicleInUse();
        }
    }

    private function assertVehicleCanBePickedUp(?Vehicle $vehicle, VehicleCondition $condition): void
    {
        if ($vehicle === null) {
            throw RentalException::vehicleNotEligible(['kendaraan tidak ditemukan']);
        }

        if (RentalTransaction::query()->open()->where('vehicle_id', $vehicle->id)->exists()) {
            throw RentalException::vehicleInUse();
        }

        $reasons = [];

        if (! in_array($vehicle->status, [VehicleStatus::Available, VehicleStatus::Booked], true)) {
            $reasons[] = 'status kendaraan '.$vehicle->status->label();
        }

        if (! $vehicle->condition->isRoadworthy() || ! $condition->isRoadworthy()) {
            $reasons[] = 'kondisi rusak berat';
        }

        if ($this->maintenance->isVehicleBlocked($vehicle->id)) {
            $reasons = [...$reasons, ...$this->maintenance->blockingReasons($vehicle->id)];
        }

        if ($reasons !== []) {
            throw RentalException::vehicleNotEligible($reasons);
        }
    }

    private function generateCode(): string
    {
        do {
            $code = 'RNT-'.now()->format('Ymd').'-'.Str::upper(Str::random(5));
        } while (RentalTransaction::query()->where('rental_code', $code)->exists());

        return $code;
    }
}
