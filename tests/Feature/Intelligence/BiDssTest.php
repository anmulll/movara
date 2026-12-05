<?php

namespace Tests\Feature\Intelligence;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Intelligence\Models\DssAnalysisRun;
use App\Modules\Intelligence\Services\BiDashboardService;
use App\Modules\Intelligence\Services\DssAnalyzerService;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Contracts\BiMetricsSource;
use Carbon\CarbonInterface;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class BiDssTest extends TestCase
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

    private function bindFakeMetrics(): void
    {
        $branchAId = $this->branchA->id;
        $branchBId = $this->branchB->id;

        $this->app->bind(BiMetricsSource::class, fn () => new class($branchAId, $branchBId) implements BiMetricsSource
        {
            public function __construct(private int $a, private int $b) {}

            public function metrics(CarbonInterface $start, CarbonInterface $end, ?array $branchIds = null): array
            {
                return [
                    'data_available' => true,
                    'revenue' => [
                        'total' => 10000000.0,
                        'previous_total' => 8000000.0,
                        'by_branch' => [$this->a => 7000000.0, $this->b => 3000000.0],
                        'by_category' => ['SUV' => 6000000.0, 'MPV' => 4000000.0],
                    ],
                    'fleet' => ['total' => 10, 'available' => 2, 'rented' => 8, 'maintenance' => 0, 'inactive' => 0],
                    'customer' => ['total' => 20, 'active' => 15, 'new' => 5, 'repeat' => 10],
                    'maintenance' => [
                        'count' => 4,
                        'total_cost' => 1500000.0,
                        'downtime_hours' => 12.5,
                        'high_frequency_vehicles' => [['vehicle_id' => 10, 'label' => 'DD-10-XY', 'count' => 3]],
                    ],
                    'branch_breakdown' => [
                        ['branch_id' => $this->a, 'revenue' => 7000000.0, 'utilization_pct' => 80.0, 'maintenance_cost' => 1000000.0],
                        ['branch_id' => $this->b, 'revenue' => 3000000.0, 'utilization_pct' => 50.0, 'maintenance_cost' => 500000.0],
                    ],
                ];
            }
        });
    }

    public function test_bi_and_dss_enforce_role_permissions_and_branch_scope(): void
    {
        foreach ([RoleName::Customer, RoleName::Teknisi, RoleName::SystemAdministrator] as $role) {
            $u = $this->userWithRole($role);
            $this->actingAs($u)->get('/bi')->assertForbidden();
            $this->actingAs($u)->get('/dss')->assertForbidden();
        }

        $finance = $this->userWithRole(RoleName::FinanceStaff, $this->branchA);
        $this->actingAs($finance)->get('/bi')->assertOk();
        $this->actingAs($finance)->get('/dss')->assertForbidden();

        $managerA = $this->userWithRole(RoleName::ManagerCabang, $this->branchA);
        $this->actingAs($managerA)->get('/bi?branch_id='.$this->branchB->id)->assertForbidden();
        $this->actingAs($managerA)->get('/bi?branch_id='.$this->branchA->id)->assertOk();
        $this->actingAs($managerA)->get('/dss')->assertOk();

        $owner = $this->userWithRole(RoleName::Owner);
        $this->actingAs($owner)->get('/bi?branch_id='.$this->branchB->id)->assertOk();
    }

    public function test_bi_service_respects_scope_and_computes_kpis(): void
    {
        $this->bindFakeMetrics();

        $c = $this->makeVerifiedCustomer();
        $v = $this->makeOperationalVehicle($this->branchA);

        Reservation::create([
            'booking_code' => 'MVR-BI-1',
            'customer_id' => $c->id,
            'vehicle_id' => $v->id,
            'branch_id' => $this->branchA->id,
            'start_at' => now(),
            'end_at' => now()->addDays(2),
            'status' => ReservationStatus::Confirmed,
            'quoted_total' => 1000000,
        ]);

        $bi = app(BiDashboardService::class);

        $ownerData = $bi->build($this->userWithRole(RoleName::Owner), now()->startOfMonth(), now()->endOfMonth());
        $this->assertSame('full', $ownerData['scope']);
        $this->assertTrue($ownerData['data_available']);
        $this->assertSame(25.0, $ownerData['revenue']['growth_pct']);
        $this->assertSame(80.0, $ownerData['fleet']['utilization_rate_pct']);
        $this->assertSame(50.0, $ownerData['customer']['retention_rate_pct']);
        $this->assertSame(15.0, $ownerData['maintenance']['cost_ratio_pct']);
        $this->assertSame(100.0, $ownerData['reservations']['completion_rate_pct']);

        $financeData = $bi->build($this->userWithRole(RoleName::FinanceStaff, $this->branchA), now()->startOfMonth(), now()->endOfMonth());
        $this->assertSame('financial', $financeData['scope']);
        $this->assertNotNull($financeData['revenue']);
        $this->assertNull($financeData['fleet']);
        $this->assertNull($financeData['maintenance']);

        $adminData = $bi->build($this->userWithRole(RoleName::AdminRental, $this->branchA), now()->startOfMonth(), now()->endOfMonth());
        $this->assertSame('limited', $adminData['scope']);
        $this->assertNull($adminData['revenue']);
        $this->assertNotNull($adminData['fleet']);
    }

    public function test_dss_marks_insufficient_data_when_unintegrated_and_stores_run_when_available(): void
    {
        $owner = $this->userWithRole(RoleName::Owner);

        // Dengan placeholder bawaan: sufficient_data = false
        $unintegrated = app(DssAnalyzerService::class)->run($owner, 'vehicle_acquisition', now()->startOfMonth(), now()->endOfMonth());
        $this->assertFalse($unintegrated->result_json['sufficient_data']);
        $this->assertSame([], $unintegrated->result_json['recommendations']);

        // Dengan data operasional tersedia: sufficient_data = true & tercatat di DB + audit
        $this->bindFakeMetrics();
        $this->actingAs($owner)->post('/dss/run', [
            'analysis_type' => 'fleet_retirement',
            'period_start' => now()->startOfMonth()->toDateString(),
            'period_end' => now()->endOfMonth()->toDateString(),
        ])->assertRedirect();

        $latest = DssAnalysisRun::query()->latest('id')->firstOrFail();
        $this->assertSame('fleet_retirement', $latest->analysis_type);
        $this->assertTrue($latest->result_json['sufficient_data']);
        $this->assertNotEmpty($latest->result_json['recommendations']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'dss.analyze', 'module' => 'intelligence', 'record_id' => $latest->id]);
    }
}
