<?php

namespace Tests\Feature\Maintenance;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Maintenance\Models\MaintenancePrediction;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Services\PredictiveMaintenanceService;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class PredictiveMaintenanceTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $branchA;

    private Branch $branchB;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->branchA = Branch::create(['code' => 'MKS', 'name' => 'Makassar', 'is_active' => true]);
        $this->branchB = Branch::create(['code' => 'GWA', 'name' => 'Gowa', 'is_active' => true]);
    }

    private function userWithRole(RoleName $role, ?Branch $branch = null): User
    {
        $u = User::factory()->create();
        $u->assignRole($role->value);
        if ($branch) {
            $u->branches()->attach($branch->id, ['is_primary' => true]);
        }

        return $u;
    }

    public function test_evaluates_high_risk_vehicle_with_transparent_factors(): void
    {
        $cat = VehicleCategory::firstOrCreate(['code' => 'SUV'], ['name' => 'SUV', 'base_daily_rate' => '600000.00', 'is_active' => true]);
        $highRiskVehicle = Vehicle::factory()->create([
            'branch_id' => $this->branchA->id,
            'vehicle_category_id' => $cat->id,
            'year' => now()->year - 7,
            'odometer_km' => 120000,
        ]);
        $lowRiskVehicle = Vehicle::factory()->create([
            'branch_id' => $this->branchA->id,
            'vehicle_category_id' => $cat->id,
            'year' => now()->year,
            'odometer_km' => 5000,
        ]);

        $customer = $this->makeVerifiedCustomer();
        for ($i = 0; $i < 10; $i++) {
            Reservation::create([
                'booking_code' => "MVR-PM-{$i}",
                'customer_id' => $customer->id,
                'vehicle_id' => $highRiskVehicle->id,
                'branch_id' => $this->branchA->id,
                'start_at' => now()->subDays(10 + $i),
                'end_at' => now()->subDays(9 + $i),
                'status' => ReservationStatus::Confirmed,
            ]);
        }

        MaintenanceWorkOrder::create([
            'work_order_number' => 'WO-PM-1', 'vehicle_id' => $highRiskVehicle->id, 'branch_id' => $this->branchA->id,
            'maintenance_type' => 'corrective', 'title' => 'Turun Mesin', 'status' => 'completed',
            'opened_at' => now()->subDays(20), 'total_cost' => 3500000, 'downtime_minutes' => 700,
        ]);
        MaintenanceWorkOrder::create([
            'work_order_number' => 'WO-PM-2', 'vehicle_id' => $highRiskVehicle->id, 'branch_id' => $this->branchA->id,
            'maintenance_type' => 'corrective', 'title' => 'Transmisi', 'status' => 'completed',
            'opened_at' => now()->subDays(10), 'total_cost' => 1000000, 'downtime_minutes' => 120,
        ]);

        $svc = app(PredictiveMaintenanceService::class);
        $predHigh = $svc->evaluateVehicle($highRiskVehicle);
        $predLow = $svc->evaluateVehicle($lowRiskVehicle);

        $this->assertSame('rule_baseline_v1', $predHigh->model_version);
        $this->assertSame(100, $predHigh->risk_score);
        $this->assertSame('CRITICAL', $predHigh->predicted_risk);
        $this->assertNotNull($predHigh->recommended_due_date);
        $this->assertCount(5, $predHigh->input_snapshot_json['triggered_factors']);

        $this->assertSame(0, $predLow->risk_score);
        $this->assertSame('LOW', $predLow->predicted_risk);
        $this->assertNull($predLow->recommended_due_date);
    }

    public function test_http_authorization_branch_scope_and_schedule_followup(): void
    {
        $this->makeOperationalVehicle($this->branchA);
        $vehicleB = $this->makeOperationalVehicle($this->branchB);

        $customer = $this->userWithRole(RoleName::Customer);
        $finance = $this->userWithRole(RoleName::FinanceStaff, $this->branchA);
        $teknisiA = $this->userWithRole(RoleName::Teknisi, $this->branchA);
        $owner = $this->userWithRole(RoleName::Owner);
        $adminA = $this->userWithRole(RoleName::AdminRental, $this->branchA);
        $managerA = $this->userWithRole(RoleName::ManagerCabang, $this->branchA);

        // Role tidak berwenang ditolak
        $this->actingAs($customer)->get('/predictive-maintenance')->assertForbidden();
        $this->actingAs($finance)->get('/predictive-maintenance')->assertForbidden();

        // Admin, Manager, Teknisi, Owner bisa melihat
        $this->actingAs($teknisiA)->get('/predictive-maintenance')->assertOk();
        $this->actingAs($owner)->get('/predictive-maintenance')->assertOk();

        // Generate prediksi hanya untuk cabang A
        $this->actingAs($adminA)->post('/predictive-maintenance/generate')->assertRedirect();
        $predA = MaintenancePrediction::where('branch_id', $this->branchA->id)->firstOrFail();
        $this->assertDatabaseMissing('maintenance_predictions', ['branch_id' => $this->branchB->id]);

        // Teknisi & Owner tidak boleh menjadwalkan tindak lanjut
        $this->actingAs($teknisiA)->post("/predictive-maintenance/{$predA->id}/schedule")->assertForbidden();
        $this->actingAs($owner)->post("/predictive-maintenance/{$predA->id}/schedule")->assertForbidden();

        // Manager Cabang A boleh menindaklanjuti menjadi MaintenanceSchedule
        $this->actingAs($managerA)->post("/predictive-maintenance/{$predA->id}/schedule")->assertRedirect();
        $predA->refresh();
        $this->assertSame('scheduled', $predA->status);
        $this->assertNotNull($predA->followed_up_schedule_id);
        $this->assertDatabaseHas('maintenance_schedules', ['id' => $predA->followed_up_schedule_id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'maintenance.prediction.schedule', 'record_id' => $predA->id]);

        // Manager A tidak bisa menjadwalkan prediksi milik cabang B
        $predB = app(PredictiveMaintenanceService::class)->evaluateVehicle($vehicleB);
        $this->actingAs($managerA)->post("/predictive-maintenance/{$predB->id}/schedule")->assertRedirect();
        $this->assertSame('pending', $predB->fresh()->status);
        $this->assertSame(1, MaintenanceSchedule::count());
    }
}
