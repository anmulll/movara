<?php

namespace Tests\Feature\Fleet;

use App\Models\User;
use App\Modules\Audit\Models\AuditLog;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Exceptions\FleetException;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Services\ChangeVehicleStatus;
use App\Modules\Fleet\Services\FleetVehicleEligibility;
use App\Modules\Identity\Enums\RoleName;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** PR-002: lifecycle status kendaraan, histori, dan kelayakan sewa. */
class VehicleStatusTest extends TestCase
{
    use RefreshDatabase;

    private Branch $branch;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->seed(RolePermissionSeeder::class);
        $this->branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
    }

    private function userWithRole(RoleName $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role->value);
        $user->branches()->attach($this->branch->id, ['is_primary' => true]);

        return $user;
    }

    private function vehicle(): Vehicle
    {
        return Vehicle::factory()->forBranch($this->branch)->create();
    }

    public function test_status_change_updates_single_active_status_with_history_and_audit(): void
    {
        $vehicle = $this->vehicle();
        $actor = $this->userWithRole(RoleName::AdminRental);
        $service = app(ChangeVehicleStatus::class);

        $service->handle($vehicle, VehicleStatus::Booked, 'Reservasi', $actor->id);
        $service->handle($vehicle, VehicleStatus::Rented, 'Pickup', $actor->id);
        $vehicle = $service->handle($vehicle, VehicleStatus::Available, 'Return', $actor->id);

        $this->assertSame(VehicleStatus::Available, $vehicle->fresh()->status);
        $this->assertSame(
            ['available', 'booked', 'rented'],
            $vehicle->statusHistories()->reorder('id')->pluck('from_status')->map->value->all(),
        );
        // Status terakhir di histori selalu sama dengan status aktif kendaraan.
        $this->assertSame($vehicle->status, $vehicle->statusHistories()->reorder('id', 'desc')->first()->to_status);
        $this->assertSame(3, $vehicle->statusHistories()->count());
        $this->assertSame(3, AuditLog::where('action', 'fleet.vehicle.status_change')->count());
    }

    public function test_invalid_transition_is_rejected_and_nothing_is_recorded(): void
    {
        $vehicle = $this->vehicle();
        app(ChangeVehicleStatus::class)->handle($vehicle, VehicleStatus::Maintenance, 'Servis');

        try {
            app(ChangeVehicleStatus::class)->handle($vehicle, VehicleStatus::Rented);
            $this->fail('Transisi Maintenance -> Rented seharusnya ditolak.');
        } catch (FleetException $e) {
            $this->assertStringContainsString('Maintenance', $e->getMessage());
        }

        $this->assertSame(VehicleStatus::Maintenance, $vehicle->fresh()->status);
        $this->assertSame(1, $vehicle->statusHistories()->count());
    }

    public function test_major_damage_vehicle_cannot_be_made_available_or_booked(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->branch)->maintenance()->majorDamage()->create();

        $this->expectException(FleetException::class);
        app(ChangeVehicleStatus::class)->handle($vehicle, VehicleStatus::Available);
    }

    public function test_admin_can_change_status_via_http_and_reason_is_required_for_maintenance(): void
    {
        $vehicle = $this->vehicle();
        $admin = $this->userWithRole(RoleName::AdminRental);

        $this->actingAs($admin)->patch(route('fleet.vehicles.status', $vehicle), ['status' => 'maintenance'])
            ->assertSessionHasErrors('reason');

        $this->actingAs($admin)->patch(route('fleet.vehicles.status', $vehicle), ['status' => 'maintenance', 'reason' => 'Ganti oli'])
            ->assertSessionHasNoErrors();

        $this->assertSame(VehicleStatus::Maintenance, $vehicle->fresh()->status);
        $this->assertDatabaseHas('vehicle_status_histories', ['vehicle_id' => $vehicle->id, 'to_status' => 'maintenance', 'changed_by' => $admin->id]);
    }

    public function test_booked_and_rented_cannot_be_set_manually(): void
    {
        $vehicle = $this->vehicle();
        $manager = $this->userWithRole(RoleName::ManagerCabang);

        $this->actingAs($manager)->patch(route('fleet.vehicles.status', $vehicle), ['status' => 'rented'])->assertForbidden();
        $this->actingAs($manager)->patch(route('fleet.vehicles.status', $vehicle), ['status' => 'booked'])->assertForbidden();

        $this->assertSame(VehicleStatus::Available, $vehicle->fresh()->status);
    }

    public function test_invalid_transition_via_http_returns_readable_error(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->branch)->lost()->create();
        $admin = $this->userWithRole(RoleName::AdminRental);

        $this->actingAs($admin)->from(route('fleet.vehicles.show', $vehicle))
            ->patch(route('fleet.vehicles.status', $vehicle), ['status' => 'available'])
            ->assertRedirect(route('fleet.vehicles.show', $vehicle))
            ->assertSessionHasErrors('status');
    }

    public function test_teknisi_can_only_move_vehicle_into_and_out_of_maintenance(): void
    {
        $vehicle = $this->vehicle();
        $teknisi = $this->userWithRole(RoleName::Teknisi);

        $this->actingAs($teknisi)->patch(route('fleet.vehicles.status', $vehicle), ['status' => 'lost', 'reason' => 'x'])->assertForbidden();

        $this->actingAs($teknisi)->patch(route('fleet.vehicles.status', $vehicle), ['status' => 'maintenance', 'reason' => 'Servis'])
            ->assertSessionHasNoErrors();
        $this->actingAs($teknisi)->patch(route('fleet.vehicles.status', $vehicle), ['status' => 'available'])
            ->assertSessionHasNoErrors();

        $this->assertSame(VehicleStatus::Available, $vehicle->fresh()->status);
    }

    public function test_eligibility_blocks_maintenance_lost_damaged_missing_and_deleted_vehicles(): void
    {
        $eligibility = new FleetVehicleEligibility;
        [$start, $end] = [now()->addDay(), now()->addDays(3)];

        $ok = $this->vehicle();
        $maintenance = Vehicle::factory()->forBranch($this->branch)->maintenance()->create();
        $lost = Vehicle::factory()->forBranch($this->branch)->lost()->create();
        $damaged = Vehicle::factory()->forBranch($this->branch)->majorDamage()->create();
        $deleted = $this->vehicle();
        $deleted->delete();

        $this->assertTrue($eligibility->isRentable($ok->id, $start, $end));
        $this->assertFalse($eligibility->isRentable($maintenance->id, $start, $end));
        $this->assertFalse($eligibility->isRentable($lost->id, $start, $end));
        $this->assertFalse($eligibility->isRentable($damaged->id, $start, $end));
        $this->assertFalse($eligibility->isRentable($deleted->id, $start, $end));
        $this->assertFalse($eligibility->isRentable(999999, $start, $end));
    }

    public function test_eligibility_blocks_period_that_contains_scheduled_maintenance(): void
    {
        $eligibility = new FleetVehicleEligibility;
        $vehicle = Vehicle::factory()->forBranch($this->branch)->create(['next_maintenance_date' => now()->addDays(5)->toDateString()]);

        $this->assertTrue($eligibility->isRentable($vehicle->id, now()->addDay(), now()->addDays(3)));
        $this->assertFalse($eligibility->isRentable($vehicle->id, now()->addDays(4), now()->addDays(6)));
    }
}
