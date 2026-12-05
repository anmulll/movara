<?php

namespace Tests\Feature\Fleet;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Services\WorkOrderService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** PR-002 3.3: status kendaraan mengikuti work order Maintenance (modul Shalom). */
class VehicleMaintenanceSyncTest extends TestCase
{
    use RefreshDatabase;

    private Branch $branch;

    private User $admin;

    private User $teknisi;

    private WorkOrderService $workOrders;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
        $this->admin = $this->userWithRole(RoleName::AdminRental);
        $this->teknisi = $this->userWithRole(RoleName::Teknisi);
        $this->workOrders = app(WorkOrderService::class);
    }

    private function userWithRole(RoleName $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role->value);
        $user->branches()->attach($this->branch->id, ['is_primary' => true]);

        return $user;
    }

    private function openWorkOrder(Vehicle $vehicle, string $title = 'Ganti kampas rem'): MaintenanceWorkOrder
    {
        return $this->workOrders->create([
            'vehicle_id' => $vehicle->id, 'branch_id' => $this->branch->id, 'maintenance_type' => 'corrective',
            'title' => $title, 'priority' => 'high', 'assigned_technician_id' => $this->teknisi->id,
        ], $this->admin);
    }

    public function test_work_order_moves_vehicle_to_maintenance_and_verified_pass_releases_it(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->branch)->create(['odometer_km' => 40000, 'condition' => VehicleCondition::MinorDamage]);

        $wo = $this->openWorkOrder($vehicle);
        $this->assertSame(VehicleStatus::Maintenance, $vehicle->fresh()->status);

        $this->workOrders->startWork($wo, $this->teknisi, 41250.7);
        $this->workOrders->completeWork($wo->fresh(), ['result_notes' => 'Selesai', 'odometer_at_service' => 41250.7], $this->teknisi);
        $this->assertSame(VehicleStatus::Maintenance, $vehicle->fresh()->status, 'Belum verified -> tetap Maintenance.');

        $this->workOrders->verifyWorkOrder($wo->fresh(), true, 'Layak sewa', $this->admin);

        $vehicle->refresh();
        $this->assertSame(VehicleStatus::Available, $vehicle->status);
        $this->assertSame(VehicleCondition::Good, $vehicle->condition);
        $this->assertSame(41250, $vehicle->odometer_km);
        $this->assertSame(['maintenance', 'available'], $vehicle->statusHistories()->reorder('id')->pluck('to_status')->map->value->all());
    }

    public function test_failed_verification_keeps_vehicle_in_maintenance(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->branch)->create();
        $wo = $this->openWorkOrder($vehicle);
        $this->workOrders->completeWork($wo, ['result_notes' => 'Selesai'], $this->teknisi);
        $this->workOrders->verifyWorkOrder($wo->fresh(), false, 'Masih bocor', $this->admin);

        $this->assertSame(VehicleStatus::Maintenance, $vehicle->fresh()->status);
    }

    public function test_vehicle_stays_in_maintenance_while_another_work_order_is_open(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->branch)->create();
        $first = $this->openWorkOrder($vehicle, 'Rem');
        $second = $this->openWorkOrder($vehicle, 'AC');

        $this->workOrders->cancel($first, 'Digabung ke WO lain', $this->admin);
        $this->assertSame(VehicleStatus::Maintenance, $vehicle->fresh()->status);

        $this->workOrders->cancel($second->fresh(), 'Batal', $this->admin);
        $this->assertSame(VehicleStatus::Available, $vehicle->fresh()->status);
    }

    public function test_rented_vehicle_and_unknown_vehicle_are_not_touched(): void
    {
        $vehicle = Vehicle::factory()->forBranch($this->branch)->status(VehicleStatus::Rented)->create();
        $this->openWorkOrder($vehicle);
        $this->assertSame(VehicleStatus::Rented, $vehicle->fresh()->status);

        // Work order untuk vehicle_id yang tidak ada di Fleet tidak boleh error.
        $wo = $this->workOrders->create([
            'vehicle_id' => 999999, 'branch_id' => $this->branch->id, 'maintenance_type' => 'corrective',
            'title' => 'Unit lama', 'priority' => 'low', 'assigned_technician_id' => $this->teknisi->id,
        ], $this->admin);
        $this->assertNotNull($wo->id);
    }
}
