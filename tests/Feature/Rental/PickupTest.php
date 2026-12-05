<?php

namespace Tests\Feature\Rental;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Exceptions\RentalException;
use App\Modules\Rental\Services\StartRental;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class PickupTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $branch;

    private User $admin;

    private int $customerId;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
        $this->admin = User::factory()->create();
        $this->admin->assignRole(RoleName::AdminRental->value);
        $this->admin->branches()->attach($this->branch->id, ['is_primary' => true]);
        $this->customerId = $this->makeVerifiedCustomer()->id;
    }

    private function reservation(Vehicle $vehicle, ReservationStatus $status = ReservationStatus::Confirmed, string $code = 'BK-1'): Reservation
    {
        return Reservation::create([
            'booking_code' => $code, 'customer_id' => $this->customerId, 'vehicle_id' => $vehicle->id, 'branch_id' => $this->branch->id,
            'start_at' => now()->subHour(), 'end_at' => now()->addDays(2), 'status' => $status,
        ]);
    }

    private function pickup(Reservation $reservation, array $override = [])
    {
        return app(StartRental::class)->handle($reservation, [
            'odometer_km' => 20000, 'condition' => 'good', 'fuel_level_percent' => 80,
            'checklist' => ['ban' => true], ...$override,
        ], $this->admin->id);
    }

    public function test_pickup_creates_active_rental_inspection_photo_and_marks_vehicle_rented(): void
    {
        Storage::fake('local');
        $vehicle = Vehicle::factory()->forBranch($this->branch)->create(['odometer_km' => 19500]);
        $res = $this->reservation($vehicle);

        $rental = $this->pickup($res, ['photos' => [UploadedFile::fake()->create('depan.jpg', 100, 'image/jpeg')]]);

        $this->assertSame(RentalStatus::Active, $rental->status);
        $this->assertSame($vehicle->id, $rental->open_vehicle_id);
        $this->assertSame(20000, $rental->start_odometer_km);
        $this->assertSame(VehicleStatus::Rented, $vehicle->fresh()->status);
        $this->assertSame(20000, $vehicle->fresh()->odometer_km);
        $this->assertSame(1, $rental->pickupInspection->photos()->count());
        $this->assertSame(['booked', 'rented'], $vehicle->statusHistories()->reorder('id')->pluck('to_status')->map->value->all());
        $this->assertDatabaseHas('audit_logs', ['action' => 'rental.pickup']);
    }

    public function test_pickup_requires_confirmed_reservation(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->branch)->create();
        $this->expectExceptionObject(RentalException::reservationNotConfirmed());
        $this->pickup($this->reservation($vehicle, ReservationStatus::PendingPayment));
    }

    public function test_same_reservation_cannot_be_picked_up_twice(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->branch)->create(['odometer_km' => 100]);
        $res = $this->reservation($vehicle);
        $this->pickup($res);

        $this->expectExceptionObject(RentalException::alreadyPickedUp());
        $this->pickup($res);
    }

    public function test_vehicle_with_open_rental_cannot_be_picked_up_again(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->branch)->create(['odometer_km' => 100]);
        $this->pickup($this->reservation($vehicle, code: 'BK-1'));

        $this->expectException(RentalException::class);
        $this->pickup($this->reservation($vehicle, code: 'BK-2'));
    }

    public function test_maintenance_vehicle_and_lower_odometer_are_rejected(): void
    {
        $maint = Vehicle::factory()->forBranch($this->branch)->maintenance()->create(['odometer_km' => 100]);
        try {
            $this->pickup($this->reservation($maint, code: 'BK-M'));
            $this->fail('Kendaraan maintenance seharusnya ditolak.');
        } catch (RentalException $e) {
            $this->assertStringContainsString('tidak layak', $e->getMessage());
        }

        $vehicle = Vehicle::factory()->forBranch($this->branch)->create(['odometer_km' => 30000]);
        $this->expectExceptionObject(RentalException::odometerDecreased(30000));
        $this->pickup($this->reservation($vehicle, code: 'BK-O'));
    }
}
