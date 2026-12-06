<?php

namespace Tests\Feature\Fleet;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Identity\Enums\RoleName;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** PR-002: master data kendaraan, validasi, branch scope, dan hak akses. */
class VehicleManagementTest extends TestCase
{
    use RefreshDatabase;

    private Branch $mks;

    private Branch $gwa;

    private VehicleCategory $category;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->seed(RolePermissionSeeder::class);

        $this->mks = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
        $this->gwa = Branch::create(['code' => 'GWA', 'name' => 'Gowa']);
        $this->category = VehicleCategory::factory()->create(['base_daily_rate' => 350000]);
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

    private function validPayload(array $overrides = []): array
    {
        return array_merge([
            'vehicle_code' => 'mks-0001',
            'plate_number' => 'dd 1234 ab',
            'vehicle_category_id' => $this->category->id,
            'branch_id' => $this->mks->id,
            'brand' => 'Toyota',
            'model' => 'Avanza',
            'year' => 2023,
            'type' => 'MPV',
            'odometer_km' => 15000,
        ], $overrides);
    }

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get(route('fleet.vehicles.index'))->assertRedirect(route('login'));
    }

    public function test_admin_can_register_vehicle_with_normalized_plate_history_and_audit(): void
    {
        $admin = $this->userWithRole(RoleName::AdminRental, $this->mks);

        $this->actingAs($admin)->post(route('fleet.vehicles.store'), $this->validPayload())
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $vehicle = Vehicle::firstOrFail();
        $this->assertSame('DD1234AB', $vehicle->plate_number);
        $this->assertSame('MKS-0001', $vehicle->vehicle_code);
        $this->assertSame(VehicleStatus::Available, $vehicle->status);
        $this->assertSame('350000.00', $vehicle->effectiveDailyRate());

        $this->assertDatabaseHas('vehicle_status_histories', [
            'vehicle_id' => $vehicle->id, 'from_status' => null, 'to_status' => 'available', 'changed_by' => $admin->id,
        ]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'fleet.vehicle.create', 'module' => 'fleet', 'user_id' => $admin->id]);
    }

    public function test_duplicate_plate_number_is_rejected_even_with_different_spacing(): void
    {
        Vehicle::factory()->forBranch($this->mks)->create(['plate_number' => 'DD1234AB']);
        $admin = $this->userWithRole(RoleName::AdminRental, $this->mks);

        $this->actingAs($admin)->post(route('fleet.vehicles.store'), $this->validPayload(['plate_number' => 'dd 1234 ab']))
            ->assertSessionHasErrors('plate_number');

        $this->assertSame(1, Vehicle::count());
    }

    public function test_required_fields_year_plate_format_and_odometer_are_validated(): void
    {
        $admin = $this->userWithRole(RoleName::AdminRental, $this->mks);

        $this->actingAs($admin)->post(route('fleet.vehicles.store'), $this->validPayload([
            'brand' => '',
            'year' => 1980,
            'plate_number' => '1234-XYZ',
            'odometer_km' => -10,
            'daily_rate' => 0,
        ]))->assertSessionHasErrors(['brand', 'year', 'plate_number', 'odometer_km', 'daily_rate']);

        $this->actingAs($admin)->post(route('fleet.vehicles.store'), $this->validPayload(['year' => now()->year + 2]))
            ->assertSessionHasErrors('year');

        $this->assertSame(0, Vehicle::count());
    }

    public function test_odometer_cannot_decrease_on_update(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->mks)->create(['odometer_km' => 20000]);
        $admin = $this->userWithRole(RoleName::AdminRental, $this->mks);

        $payload = $vehicle->only(['vehicle_code', 'plate_number', 'vehicle_category_id', 'branch_id', 'brand', 'model', 'year', 'type']);

        $this->actingAs($admin)->put(route('fleet.vehicles.update', $vehicle), [...$payload, 'odometer_km' => 19000])
            ->assertSessionHasErrors('odometer_km');

        $this->actingAs($admin)->put(route('fleet.vehicles.update', $vehicle), [...$payload, 'odometer_km' => 21000])
            ->assertSessionHasNoErrors();

        $this->assertSame(21000, $vehicle->fresh()->odometer_km);
        $this->assertDatabaseHas('audit_logs', ['action' => 'fleet.vehicle.update']);
    }

    public function test_status_cannot_be_changed_through_regular_update(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->mks)->create();
        $admin = $this->userWithRole(RoleName::AdminRental, $this->mks);
        $payload = $vehicle->only(['vehicle_code', 'plate_number', 'vehicle_category_id', 'branch_id', 'brand', 'model', 'year', 'type']);

        $this->actingAs($admin)->put(route('fleet.vehicles.update', $vehicle), [...$payload, 'status' => 'rented']);

        $this->assertSame(VehicleStatus::Available, $vehicle->fresh()->status);
    }

    public function test_admin_cannot_register_vehicle_in_another_branch(): void
    {
        $admin = $this->userWithRole(RoleName::AdminRental, $this->mks);

        $this->actingAs($admin)->post(route('fleet.vehicles.store'), $this->validPayload(['branch_id' => $this->gwa->id]))
            ->assertSessionHasErrors('branch_id');
    }

    public function test_index_is_scoped_to_user_branches_and_supports_filters(): void
    {
        Vehicle::factory()->forBranch($this->mks)->create();
        Vehicle::factory()->forBranch($this->mks)->maintenance()->create();
        Vehicle::factory()->forBranch($this->gwa)->create();

        $admin = $this->userWithRole(RoleName::AdminRental, $this->mks);
        $owner = $this->userWithRole(RoleName::Owner);

        $this->actingAs($admin)->get(route('fleet.vehicles.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('vehicles.data', 2));

        $this->actingAs($admin)->get(route('fleet.vehicles.index', ['status' => 'maintenance']))
            ->assertInertia(fn (Assert $page) => $page->has('vehicles.data', 1));

        // Filter ke cabang lain tetap tidak bisa menembus branch scope.
        $this->actingAs($admin)->get(route('fleet.vehicles.index', ['branch_id' => $this->gwa->id]))
            ->assertInertia(fn (Assert $page) => $page->has('vehicles.data', 0));

        // Owner melihat semua cabang.
        $this->actingAs($owner)->get(route('fleet.vehicles.index'))
            ->assertInertia(fn (Assert $page) => $page->has('vehicles.data', 3));
    }

    public function test_user_cannot_view_update_or_delete_vehicle_of_other_branch(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->gwa)->create();
        $manager = $this->userWithRole(RoleName::ManagerCabang, $this->mks);

        $this->actingAs($manager)->get(route('fleet.vehicles.show', $vehicle))->assertForbidden();
        $this->actingAs($manager)->put(route('fleet.vehicles.update', $vehicle), ['brand' => 'X'])->assertForbidden();
        $this->actingAs($manager)->delete(route('fleet.vehicles.destroy', $vehicle))->assertForbidden();
    }

    public function test_roles_without_fleet_permission_are_forbidden(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        $finance = $this->userWithRole(RoleName::FinanceStaff, $this->mks);
        $teknisi = $this->userWithRole(RoleName::Teknisi, $this->mks);
        $sysadmin = $this->userWithRole(RoleName::SystemAdministrator);

        $this->actingAs($customer)->get(route('fleet.vehicles.index'))->assertForbidden();
        $this->actingAs($finance)->get(route('fleet.vehicles.index'))->assertForbidden();
        $this->actingAs($sysadmin)->get(route('fleet.vehicles.index'))->assertForbidden();
        $this->actingAs($teknisi)->post(route('fleet.vehicles.store'), $this->validPayload())->assertForbidden();

        $this->assertSame(0, Vehicle::count());
    }

    public function test_only_manager_can_delete_and_rented_vehicle_cannot_be_deleted(): void
    {
        $available = Vehicle::factory()->forBranch($this->mks)->create();
        $rented = Vehicle::factory()->forBranch($this->mks)->status(VehicleStatus::Rented)->create();

        $admin = $this->userWithRole(RoleName::AdminRental, $this->mks);
        $manager = $this->userWithRole(RoleName::ManagerCabang, $this->mks);

        $this->actingAs($admin)->delete(route('fleet.vehicles.destroy', $available))->assertForbidden();

        $this->actingAs($manager)->delete(route('fleet.vehicles.destroy', $rented))->assertSessionHasErrors('vehicle');
        $this->assertNotSoftDeleted($rented);

        $this->actingAs($manager)->delete(route('fleet.vehicles.destroy', $available))->assertRedirect(route('fleet.vehicles.index'));
        $this->assertSoftDeleted($available);
        $this->assertDatabaseHas('audit_logs', ['action' => 'fleet.vehicle.delete']);
    }

    public function test_category_in_use_cannot_be_deleted(): void
    {
        $manager = $this->userWithRole(RoleName::ManagerCabang, $this->mks);
        Vehicle::factory()->forBranch($this->mks)->create(['vehicle_category_id' => $this->category->id]);
        $unused = VehicleCategory::factory()->create();

        $this->actingAs($manager)->delete(route('fleet.categories.destroy', $this->category))->assertSessionHasErrors('category');
        $this->assertModelExists($this->category);

        $this->actingAs($manager)->delete(route('fleet.categories.destroy', $unused))->assertSessionHasNoErrors();
        $this->assertModelMissing($unused);
    }
}
