<?php

namespace Tests\Feature\Rental;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Exceptions\RentalException;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Rental\Services\CompleteRental;
use App\Modules\Rental\Services\ReturnRental;
use App\Modules\Rental\Services\StartRental;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class ReturnAndCompleteTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $branch;

    private User $admin;

    private int $customerId;

    private Vehicle $vehicle;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
        $this->admin = User::factory()->create();
        $this->admin->assignRole(RoleName::AdminRental->value);
        $this->admin->branches()->attach($this->branch->id, ['is_primary' => true]);
        $this->customerId = $this->makeVerifiedCustomer()->id;
        $this->vehicle = Vehicle::factory()->forBranch($this->branch)->create(['odometer_km' => 10000]);
    }

    private function activeRental(): RentalTransaction
    {
        $res = Reservation::create([
            'booking_code' => 'BK-'.uniqid(), 'customer_id' => $this->customerId, 'vehicle_id' => $this->vehicle->id, 'branch_id' => $this->branch->id,
            'start_at' => now()->subDay(), 'end_at' => now()->addDay(), 'status' => ReservationStatus::Confirmed,
        ]);

        return app(StartRental::class)->handle($res, ['odometer_km' => $this->vehicle->fresh()->odometer_km, 'condition' => 'good'], $this->admin->id);
    }

    private function returnIt(RentalTransaction $rental, array $override = []): RentalTransaction
    {
        return app(ReturnRental::class)->handle($rental, [
            'odometer_km' => 10350, 'condition' => 'good', 'fuel_level_percent' => 50, ...$override,
        ], $this->admin->id);
    }

    public function test_full_lifecycle_pickup_return_complete_releases_vehicle(): void
    {
        $rental = $this->returnIt($this->activeRental(), [
            'charges' => [['type' => 'fuel', 'description' => 'BBM kurang', 'amount' => 50000]],
        ]);

        $this->assertSame(RentalStatus::Returned, $rental->status);
        $this->assertSame(350, $rental->distanceKm());
        $this->assertSame('50000.00', $rental->totalCharges());
        $this->assertSame(VehicleStatus::Rented, $this->vehicle->fresh()->status, 'Kendaraan tetap Rented sampai rental selesai.');
        $this->assertSame(10350, $this->vehicle->fresh()->odometer_km);

        $rental = app(CompleteRental::class)->handle($rental, $this->admin->id);

        $this->assertSame(RentalStatus::Completed, $rental->status);
        $this->assertNull($rental->open_vehicle_id);
        $this->assertSame(VehicleStatus::Available, $this->vehicle->fresh()->status);
        $this->assertDatabaseHas('audit_logs', ['action' => 'rental.return']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'rental.complete']);

        // Kendaraan bisa langsung disewa lagi setelah rental selesai.
        $this->assertSame(RentalStatus::Active, $this->activeRental()->status);
    }

    public function test_end_odometer_cannot_be_below_start(): void
    {
        $rental = $this->activeRental();

        $this->expectExceptionObject(RentalException::endOdometerBelowStart(10000));
        $this->returnIt($rental, ['odometer_km' => 9999]);
    }

    public function test_rental_cannot_be_completed_before_return_and_cannot_return_twice(): void
    {
        $rental = $this->activeRental();

        try {
            app(CompleteRental::class)->handle($rental, $this->admin->id);
            $this->fail('Rental aktif seharusnya tidak bisa langsung diselesaikan.');
        } catch (RentalException $e) {
            $this->assertSame(RentalException::notReturned()->getMessage(), $e->getMessage());
        }

        $this->returnIt($rental);
        $this->expectExceptionObject(RentalException::notActive());
        $this->returnIt($rental);
    }

    public function test_major_damage_creates_report_and_charge_and_sends_vehicle_to_maintenance(): void
    {
        $rental = $this->returnIt($this->activeRental(), [
            'damages' => [
                ['severity' => 'minor', 'part' => 'spion kiri', 'description' => 'Baret', 'estimated_cost' => 150000, 'charge' => false],
                ['severity' => 'major', 'part' => 'bumper depan', 'description' => 'Pecah', 'estimated_cost' => 2500000, 'charge' => true],
            ],
            'charges' => [['type' => 'late_return', 'description' => 'Telat 5 jam', 'amount' => 100000]],
        ]);

        $this->assertSame(2, $rental->damageReports()->count());
        $this->assertSame('2600000.00', $rental->totalCharges());
        $this->assertSame(VehicleCondition::MajorDamage, $this->vehicle->fresh()->condition);

        app(CompleteRental::class)->handle($rental, $this->admin->id);

        $this->assertSame(VehicleStatus::Maintenance, $this->vehicle->fresh()->status);
        $this->assertSame(RentalStatus::Completed, $rental->fresh()->status);
    }
}
