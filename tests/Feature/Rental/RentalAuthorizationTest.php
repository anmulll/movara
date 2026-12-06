<?php

namespace Tests\Feature\Rental;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Rental\Services\ReturnRental;
use App\Modules\Rental\Services\StartRental;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class RentalAuthorizationTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $mks;

    private Branch $gwa;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->mks = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
        $this->gwa = Branch::create(['code' => 'GWA', 'name' => 'Gowa']);
    }

    private function userWithRole(RoleName $role, ?Branch $branch = null): User
    {
        $user = User::factory()->create();
        $user->assignRole($role->value);
        if ($branch) {
            $user->branches()->attach($branch->id, ['is_primary' => true]);
        }

        return $user;
    }

    private function confirmedReservation(Branch $branch): Reservation
    {
        $vehicle = Vehicle::factory()->forBranch($branch)->create(['odometer_km' => 0]);

        return Reservation::create([
            'booking_code' => 'BK-'.uniqid(), 'customer_id' => $this->makeVerifiedCustomer()->id, 'vehicle_id' => $vehicle->id,
            'branch_id' => $branch->id, 'start_at' => now()->subHour(), 'end_at' => now()->addDay(), 'status' => ReservationStatus::Confirmed,
        ]);
    }

    public function test_rental_permissions_per_role(): void
    {
        $admin = $this->userWithRole(RoleName::AdminRental, $this->mks);
        $manager = $this->userWithRole(RoleName::ManagerCabang, $this->mks);
        $finance = $this->userWithRole(RoleName::FinanceStaff, $this->mks);
        $owner = $this->userWithRole(RoleName::Owner);
        $customer = $this->userWithRole(RoleName::Customer);
        $sysadmin = $this->userWithRole(RoleName::SystemAdministrator);

        foreach ([$admin, $manager] as $user) {
            $this->assertTrue($user->can('rental.pickup'));
            $this->assertTrue($user->can('rental.return'));
            $this->assertTrue($user->can('rental.complete'));
        }

        $this->assertTrue($finance->can('rental.view'));
        $this->assertFalse($finance->can('rental.pickup'));
        $this->assertTrue($owner->can('viewAny', RentalTransaction::class));
        $this->assertFalse($owner->can('rental.return'));
        $this->assertFalse($customer->can('viewAny', RentalTransaction::class));
        $this->assertFalse($sysadmin->can('viewAny', RentalTransaction::class));
    }

    public function test_pickup_return_and_complete_are_branch_scoped_and_status_aware(): void
    {
        $adminMks = $this->userWithRole(RoleName::AdminRental, $this->mks);
        $adminGwa = $this->userWithRole(RoleName::AdminRental, $this->gwa);
        $reservation = $this->confirmedReservation($this->mks);

        $this->assertTrue($adminMks->can('pickup', [RentalTransaction::class, $reservation]));
        $this->assertFalse($adminGwa->can('pickup', [RentalTransaction::class, $reservation]));

        $rental = app(StartRental::class)->handle($reservation, ['odometer_km' => 0, 'condition' => 'good'], $adminMks->id);

        $this->assertTrue($adminMks->can('view', $rental));
        $this->assertFalse($adminGwa->can('view', $rental));
        $this->assertTrue($adminMks->can('return', $rental));
        $this->assertFalse($adminMks->can('complete', $rental), 'Rental aktif belum bisa diselesaikan.');

        $rental = app(ReturnRental::class)->handle($rental, ['odometer_km' => 100, 'condition' => 'good'], $adminMks->id);

        $this->assertFalse($adminMks->can('return', $rental), 'Rental yang sudah dikembalikan tidak bisa di-return lagi.');
        $this->assertTrue($adminMks->can('complete', $rental));
    }
}
