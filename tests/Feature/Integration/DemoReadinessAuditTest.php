<?php

namespace Tests\Feature\Integration;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Intelligence\Services\BiDashboardService;
use App\Modules\Intelligence\Services\DssAnalyzerService;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Services\PredictiveMaintenanceService;
use App\Modules\Maintenance\Services\WorkOrderService;
use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Pricing\Models\PromoVoucher;
use App\Modules\Pricing\Services\PriceSnapshotService;
use App\Modules\Pricing\Services\PricingCalculator;
use App\Modules\Pricing\Services\PricingRuleService;
use App\Modules\Pricing\Services\PromoVoucherService;
use App\Modules\Pricing\Support\PriceInput;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Services\CreateReservation;
use Carbon\Carbon;
use Database\Seeders\MembershipLevelSeeder;
use Database\Seeders\PricingRiskDraftSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class DemoReadinessAuditTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([
            RolePermissionSeeder::class,
            PricingRiskDraftSeeder::class,
            MembershipLevelSeeder::class,
        ]);
    }

    public function test_dynamic_pricing_demo_scenario_a_vs_scenario_b_and_bidirectional_rule_switching(): void
    {
        $owner = User::factory()->create();
        $owner->assignRole(RoleName::Owner->value);

        $ruleService = app(PricingRuleService::class);
        $calculator = app(PricingCalculator::class);

        $normalRule = $ruleService->active();
        $this->assertSame('default', $normalRule->code);
        $this->assertSame('multiplicative_v1', $normalRule->formula_key);
        $this->assertFalse((bool) ($normalRule->config_json['risk_multiplier_enabled'] ?? false));

        $highDemandRule = PricingRuleSet::create([
            'code' => 'demo_high_demand',
            'version' => 1,
            'formula_key' => 'multiplicative_v1',
            'config_json' => [
                'demand_multiplier' => '1.2500',
                'season_multipliers' => [],
                'risk_multiplier_enabled' => false,
                'risk_multipliers' => ['LOW' => '1.0000', 'MEDIUM' => '1.0000', 'HIGH' => '1.0000', 'CRITICAL' => '1.0000'],
            ],
            'is_active' => false,
        ]);

        $start = Carbon::parse('2027-07-01 09:00');
        $end = $start->copy()->addDays(3);
        $input = new PriceInput(
            basePricePerDay: '350000',
            start: $start,
            end: $end,
            membershipDiscountRate: '0.05',
            additionalCharges: [],
            riskLevel: 'HIGH',
        );

        // Scenario A: Normal Pricing (350.000 * 3 * 1.0 = 1.050.000; Silver 5% = -52.500 -> 997.500)
        $scenarioA = $calculator->calculate($input, $normalRule);
        $this->assertSame('1050000.00', $scenarioA->subtotal);
        $this->assertSame('997500.00', $scenarioA->total);

        // Activate Scenario B (High Demand 1.25x)
        $ruleService->approve($highDemandRule, $owner);
        $this->assertSame($highDemandRule->id, $ruleService->active()->id);
        $this->assertFalse($normalRule->fresh()->is_active);

        // Scenario B: High Demand (350.000 * 3 * 1.25 = 1.312.500; Silver 5% = -65.625 -> 1.246.875)
        $scenarioB = $calculator->calculate($input, $ruleService->active());
        $this->assertSame('1312500.00', $scenarioB->subtotal);
        $this->assertSame('1246875.00', $scenarioB->total);
        $this->assertGreaterThan((float) $scenarioA->total, (float) $scenarioB->total);

        // Switch back to Scenario A (default v1)
        $ruleService->approve($normalRule->fresh(), $owner);
        $this->assertSame($normalRule->id, $ruleService->active()->id);
        $this->assertFalse($highDemandRule->fresh()->is_active);

        // Voucher MOVARA10 validation on 3-day booking
        PromoVoucher::create([
            'code' => 'MOVARA10',
            'name' => 'Diskon 10% Sewa Minimal 2 Hari',
            'discount_type' => 'percent',
            'discount_value' => 10,
            'min_days' => 2,
            'max_discount' => 200000,
            'quota' => 100,
            'valid_from' => now()->subDay(),
            'valid_until' => now()->addMonths(3),
            'is_active' => true,
        ]);

        $voucherResult = app(PromoVoucherService::class)->evaluate('MOVARA10', 3, 1050000.0);
        $this->assertSame(105000.0, $voucherResult['discount_amount']);

        // Snapshot immutability when rule changes after reservation is created
        $branch = Branch::create(['code' => 'MKS', 'name' => 'Cabang Makassar']);
        $customer = $this->makeVerifiedCustomer();
        $vehicle = $this->makeOperationalVehicle($branch, '350000.00');
        $res = app(CreateReservation::class)->handle($customer->id, $vehicle->id, $branch->id, null, now()->addDays(2), now()->addDays(5));
        $originalTotal = $res->fresh()->quoted_total;

        $ruleService->approve($highDemandRule->fresh(), $owner);
        $this->assertSame($originalTotal, $res->fresh()->quoted_total);
    }

    public function test_predictive_maintenance_vehicle_a_good_vs_vehicle_b_high_risk_and_schedule_conversion(): void
    {
        $branch = Branch::create(['code' => 'MKS', 'name' => 'Cabang Makassar']);
        $manager = User::factory()->create();
        $manager->assignRole(RoleName::ManagerCabang->value);
        $manager->branches()->attach($branch->id, ['is_primary' => true]);

        $customer = $this->makeVerifiedCustomer();

        // Vehicle A: Kondisi baik (odometer 15.200 km, tahun 2024, 0 WO)
        $vehicleA = $this->makeOperationalVehicle($branch, '350000.00');
        $vehicleA->update(['year' => now()->year - 2, 'odometer_km' => 15200]);

        // Vehicle B: Membutuhkan perhatian (odometer 61.000 km, umur 5 tahun, 5 booking 90d, 2 corrective WO >= 3jt)
        $vehicleB = $this->makeOperationalVehicle($branch, '350000.00');
        $vehicleB->update(['year' => now()->year - 5, 'odometer_km' => 61000]);

        for ($i = 1; $i <= 5; $i++) {
            Reservation::create([
                'booking_code' => "HIST-VB-0{$i}",
                'customer_id' => $customer->id,
                'vehicle_id' => $vehicleB->id,
                'branch_id' => $branch->id,
                'return_branch_id' => $branch->id,
                'start_at' => now()->subDays(12 * $i),
                'end_at' => now()->subDays(12 * $i - 2),
                'status' => ReservationStatus::Confirmed,
                'quoted_total' => 700000,
                'currency' => 'IDR',
            ]);
        }

        foreach ([['WO-VB-1', 1700000, 90], ['WO-VB-2', 1500000, 30]] as [$woNum, $cost, $daysAgo]) {
            MaintenanceWorkOrder::create([
                'work_order_number' => $woNum,
                'vehicle_id' => $vehicleB->id,
                'branch_id' => $branch->id,
                'maintenance_type' => 'corrective',
                'source_type' => 'manual',
                'title' => "Perbaikan {$woNum}",
                'priority' => 'high',
                'status' => 'verified',
                'opened_at' => now()->subDays($daysAgo),
                'completed_at' => now()->subDays($daysAgo - 1),
                'verified_at' => now()->subDays($daysAgo - 1),
                'total_cost' => $cost,
                'downtime_minutes' => 300,
                'inspection_passed' => true,
            ]);
        }

        $service = app(PredictiveMaintenanceService::class);
        $predA = $service->evaluateVehicle($vehicleA, $manager);
        $predB = $service->evaluateVehicle($vehicleB, $manager);

        $this->assertSame('rule_baseline_v1', $predA->model_version);
        $this->assertSame('LOW', $predA->predicted_risk);
        $this->assertSame(0, $predA->risk_score);

        $this->assertSame('rule_baseline_v1', $predB->model_version);
        $this->assertSame('HIGH', $predB->predicted_risk);
        $this->assertSame(70, $predB->risk_score);
        $this->assertCount(5, $predB->input_snapshot_json['triggered_factors']);

        // Convert Vehicle B prediction to maintenance schedule
        $schedule = $service->scheduleFromPrediction($predB, $manager);
        $this->assertSame($vehicleB->id, $schedule->vehicle_id);
        $this->assertSame('scheduled', $predB->fresh()->status);
        $this->assertSame($schedule->id, $predB->fresh()->followed_up_schedule_id);
    }

    public function test_maintenance_work_order_blocks_fleet_booking_and_releases_on_verify(): void
    {
        $branch = Branch::create(['code' => 'MKS', 'name' => 'Cabang Makassar']);
        $admin = User::factory()->create();
        $admin->assignRole(RoleName::AdminRental->value);
        $admin->branches()->attach($branch->id, ['is_primary' => true]);

        $manager = User::factory()->create();
        $manager->assignRole(RoleName::ManagerCabang->value);
        $manager->branches()->attach($branch->id, ['is_primary' => true]);

        $teknisi = User::factory()->create();
        $teknisi->assignRole(RoleName::Teknisi->value);
        $teknisi->branches()->attach($branch->id, ['is_primary' => true]);

        $customer = $this->makeVerifiedCustomer();
        $vehicle = $this->makeOperationalVehicle($branch, '350000.00');
        $this->assertSame(VehicleStatus::Available, $vehicle->fresh()->status);

        $woService = app(WorkOrderService::class);
        $wo = $woService->create([
            'vehicle_id' => $vehicle->id,
            'branch_id' => $branch->id,
            'maintenance_type' => 'corrective',
            'title' => 'Perbaikan Rem Demo',
            'priority' => 'high',
            'assigned_technician_id' => $teknisi->id,
        ], $admin);

        // Vehicle automatically transitions to maintenance
        $this->assertSame(VehicleStatus::Maintenance, $vehicle->fresh()->status);

        // Reservation attempt must be rejected
        try {
            app(CreateReservation::class)->handle($customer->id, $vehicle->id, $branch->id, null, now()->addDay(), now()->addDays(3));
            $this->fail('Kendaraan dalam status maintenance seharusnya ditolak untuk reservasi.');
        } catch (ReservationException $e) {
            $this->assertNotEmpty($e->getMessage());
        }

        // Complete & verify WO -> vehicle returns to available
        $wo = $woService->startWork($wo->fresh(), $teknisi);
        $wo = $woService->completeWork($wo->fresh(), ['labor_cost' => 150000, 'result_notes' => 'Selesai diperbaiki'], $teknisi);
        $woService->verifyWorkOrder($wo->fresh(), true, 'Laik jalan', $manager);

        $this->assertSame(VehicleStatus::Available, $vehicle->fresh()->status);
    }

    public function test_bi_kpis_and_all_three_dss_scenarios_return_valid_results(): void
    {
        $branch = Branch::create(['code' => 'MKS', 'name' => 'Cabang Makassar']);
        $owner = User::factory()->create();
        $owner->assignRole(RoleName::Owner->value);

        $this->makeOperationalVehicle($branch, '350000.00');

        $bi = app(BiDashboardService::class)->build($owner, now()->subDays(30), now());
        $this->assertSame('full', $bi['scope']);
        $this->assertTrue($bi['data_available']);
        $this->assertArrayHasKey('revenue', $bi);
        $this->assertArrayHasKey('fleet', $bi);
        $this->assertArrayHasKey('customer', $bi);
        $this->assertArrayHasKey('maintenance', $bi);
        $this->assertArrayHasKey('reservations', $bi);

        $dss = app(DssAnalyzerService::class);
        foreach (['vehicle_acquisition', 'fleet_retirement', 'branch_performance'] as $type) {
            $run = $dss->run($owner, $type, now()->subDays(30), now());
            $this->assertSame($type, $run->analysis_type);
            $this->assertTrue($run->result_json['sufficient_data']);
            $this->assertNotEmpty($run->result_json['summary']);
        }
    }
}
