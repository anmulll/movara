<?php

namespace Tests\Feature\Maintenance;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Maintenance\Enums\ScheduleStatus;
use App\Modules\Maintenance\Enums\WorkOrderStatus;
use App\Modules\Maintenance\Events\MaintenanceScheduleDue;
use App\Modules\Maintenance\Exceptions\MaintenanceException;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Models\SparePart;
use App\Modules\Maintenance\Services\PreventiveScheduleService;
use App\Modules\Maintenance\Services\SparePartService;
use App\Modules\Maintenance\Services\WorkOrderService;
use App\Modules\Reservation\Services\AvailabilityService;
use App\Shared\Support\Contracts\MaintenanceBlockChecker;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class MaintenanceTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $branchMks;

    private Branch $branchGwa;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->branchMks = Branch::create(['code' => 'MKS', 'name' => 'Makassar', 'is_active' => true]);
        $this->branchGwa = Branch::create(['code' => 'GWA', 'name' => 'Gowa', 'is_active' => true]);
    }

    private function userWithRole(RoleName $role, ?Branch $branch = null): User
    {
        $user = User::factory()->create();
        $user->assignRole($role->value);
        if ($branch !== null) {
            $user->branches()->attach($branch->id, ['is_primary' => true]);
        }

        return $user;
    }

    public function test_preventive_schedule_triggers_upcoming_and_due_by_date_and_odometer_idempotently(): void
    {
        Event::fake([MaintenanceScheduleDue::class]);

        $admin = $this->userWithRole(RoleName::AdminRental, $this->branchMks);
        $schedules = app(PreventiveScheduleService::class);

        $schedule = $schedules->create([
            'vehicle_id' => 101,
            'branch_id' => $this->branchMks->id,
            'maintenance_type' => 'Ganti Oli & Filter',
            'due_date' => now()->addDays(20),
            'due_odometer_km' => 15000,
            'last_known_odometer_km' => 12000,
        ], $admin);

        $this->assertSame(ScheduleStatus::Scheduled, $schedule->status);
        Event::assertNotDispatched(MaintenanceScheduleDue::class);

        // Mendekati batas km (14600 >= 15000 - 500) -> upcoming
        $schedules->syncVehicleOdometer(101, 14600, $admin);
        $this->assertSame(ScheduleStatus::Upcoming, $schedule->fresh()->status);
        Event::assertNotDispatched(MaintenanceScheduleDue::class);

        // Mencapai target km -> due & event dipancarkan 1 kali
        $schedules->syncVehicleOdometer(101, 15050, $admin);
        $this->assertSame(ScheduleStatus::Due, $schedule->fresh()->status);
        Event::assertDispatchedTimes(MaintenanceScheduleDue::class, 1);

        // Evaluasi ulang scheduler tidak menggandakan event
        $newlyDue = $schedules->evaluateDueSchedules();
        $this->assertSame(0, $newlyDue);
        Event::assertDispatchedTimes(MaintenanceScheduleDue::class, 1);

        // Jadwal berbasis tanggal yang sudah lewat -> due oleh scheduler
        $dateSchedule = $schedules->create([
            'vehicle_id' => 102,
            'branch_id' => $this->branchMks->id,
            'maintenance_type' => 'Servis Rem',
            'due_date' => now()->addHours(2),
        ], $admin);
        $this->assertSame(ScheduleStatus::Upcoming, $dateSchedule->status);

        $newlyDueAfterTime = $schedules->evaluateDueSchedules(now()->addHours(3));
        $this->assertSame(1, $newlyDueAfterTime);
        $this->assertSame(ScheduleStatus::Due, $dateSchedule->fresh()->status);
        Event::assertDispatchedTimes(MaintenanceScheduleDue::class, 2);
    }

    public function test_work_order_lifecycle_technician_validation_and_sparepart_cost_recalculation(): void
    {
        $admin = $this->userWithRole(RoleName::AdminRental, $this->branchMks);
        $teknisi = $this->userWithRole(RoleName::Teknisi, $this->branchMks);
        $nonTeknisi = $this->userWithRole(RoleName::FinanceStaff, $this->branchMks);

        $woService = app(WorkOrderService::class);
        $partService = app(SparePartService::class);

        $oli = $partService->create([
            'part_code' => 'OLI-10W40',
            'name' => 'Oli Mesin Sintetik',
            'unit' => 'liter',
            'default_unit_cost' => 85000,
        ], $admin);

        // Penugasan ke role non-Teknisi ditolak
        try {
            $woService->create([
                'vehicle_id' => 201,
                'branch_id' => $this->branchMks->id,
                'maintenance_type' => 'corrective',
                'title' => 'Perbaikan Kopling',
                'priority' => 'high',
                'assigned_technician_id' => $nonTeknisi->id,
            ], $admin);
            $this->fail('Seharusnya menolak non-teknisi');
        } catch (MaintenanceException $e) {
            $this->assertStringContainsString('Teknisi', $e->getMessage());
        }

        $wo = $woService->create([
            'vehicle_id' => 201,
            'branch_id' => $this->branchMks->id,
            'maintenance_type' => 'corrective',
            'source_type' => 'damage_report',
            'title' => 'Penggantian Oli & Kampas',
            'priority' => 'high',
            'assigned_technician_id' => $teknisi->id,
            'labor_cost' => 100000,
        ], $admin);

        $this->assertStringStartsWith('WO-', $wo->work_order_number);
        $this->assertSame(WorkOrderStatus::Open, $wo->status);

        $woService->startWork($wo, $teknisi, 45120.5);
        $this->assertSame(WorkOrderStatus::InProgress, $wo->fresh()->status);

        $woService->addSparePartUsage($wo->fresh(), $oli->id, 4, null, '4 liter oli', $teknisi);
        $woFresh = $wo->fresh();
        $this->assertSame('340000.00', $woFresh->parts_cost);
        $this->assertSame('440000.00', $woFresh->total_cost);

        $woService->completeWork($woFresh, [
            'labor_cost' => 150000,
            'odometer_at_service' => 45120.5,
            'downtime_minutes' => 90,
            'result_notes' => 'Selesai diganti dan diuji jalan',
        ], $teknisi);

        $completed = $wo->fresh();
        $this->assertSame(WorkOrderStatus::Completed, $completed->status);
        $this->assertSame('490000.00', $completed->total_cost);
        $this->assertSame(90, $completed->downtime_minutes);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'maintenance.work_order.complete',
            'module' => 'maintenance',
            'record_id' => $wo->id,
        ]);
    }

    public function test_vehicle_is_blocked_from_availability_until_maintenance_verified_passed(): void
    {
        $admin = $this->userWithRole(RoleName::AdminRental, $this->branchMks);
        $teknisi = $this->userWithRole(RoleName::Teknisi, $this->branchMks);

        $schedules = app(PreventiveScheduleService::class);
        $woService = app(WorkOrderService::class);
        $availability = app(AvailabilityService::class);
        $blockChecker = app(MaintenanceBlockChecker::class);
        $this->makeOperationalVehicle($this->branchMks, '500000.00', 301);

        $start = now()->addDay();
        $end = now()->addDays(3);

        // Sebelum ada schedule due / WO, kendaraan tersedia
        $this->assertTrue($availability->isAvailable(301, $start, $end));

        // Jadwal due memblokir kendaraan
        $schedule = $schedules->create([
            'vehicle_id' => 301,
            'branch_id' => $this->branchMks->id,
            'maintenance_type' => 'Servis Rutin',
            'due_date' => now()->subHour(),
        ], $admin);

        $this->assertTrue($blockChecker->isVehicleBlocked(301));
        $this->assertFalse($availability->isAvailable(301, $start, $end));

        // Buat WO dari jadwal, selesaikan tapi belum diverifikasi -> tetap diblokir
        $wo = $woService->create([
            'vehicle_id' => 301,
            'branch_id' => $this->branchMks->id,
            'maintenance_schedule_id' => $schedule->id,
            'maintenance_type' => 'preventive',
            'title' => 'Eksekusi Servis Rutin',
            'priority' => 'medium',
            'assigned_technician_id' => $teknisi->id,
        ], $admin);

        $woService->completeWork($wo, ['result_notes' => 'Selesai servis'], $teknisi);
        $this->assertFalse($availability->isAvailable(301, $start, $end));

        // Jika verifikasi gagal inspeksi -> tetap diblokir
        $woService->verifyWorkOrder($wo->fresh(), false, 'Masih ada kebocoran oli', $admin);
        $this->assertTrue($blockChecker->isVehicleBlocked(301));
        $this->assertFalse($availability->isAvailable(301, $start, $end));

        // Buat WO corrective baru sampai verified lolos -> jadwal selesai & blokir terbuka
        $wo2 = $woService->create([
            'vehicle_id' => 301,
            'branch_id' => $this->branchMks->id,
            'maintenance_schedule_id' => $schedule->id,
            'maintenance_type' => 'corrective',
            'title' => 'Perbaikan Seal Oli',
            'priority' => 'high',
            'assigned_technician_id' => $teknisi->id,
        ], $admin);
        $woService->completeWork($wo2, ['result_notes' => 'Seal diganti'], $teknisi);
        $woService->verifyWorkOrder($wo2->fresh(), true, 'Bebas bocor, layak sewa', $admin);

        $this->assertSame(ScheduleStatus::Completed, $schedule->fresh()->status);
        $this->assertFalse($blockChecker->isVehicleBlocked(301));
        $this->assertTrue($availability->isAvailable(301, $start, $end));
    }

    public function test_http_authorization_branch_scope_and_technician_execution_flow(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        $finance = $this->userWithRole(RoleName::FinanceStaff, $this->branchMks);
        $owner = $this->userWithRole(RoleName::Owner);
        $adminMks = $this->userWithRole(RoleName::AdminRental, $this->branchMks);
        $teknisiMks = $this->userWithRole(RoleName::Teknisi, $this->branchMks);
        $teknisiGwa = $this->userWithRole(RoleName::Teknisi, $this->branchGwa);

        // Role tidak berwenang ditolak
        $this->actingAs($customer)->get('/maintenance')->assertForbidden();
        $this->actingAs($finance)->get('/maintenance')->assertForbidden();

        // Owner hanya boleh melihat (read-only)
        $this->actingAs($owner)->get('/maintenance')->assertOk();
        $this->actingAs($owner)->post('/maintenance/schedules', [
            'vehicle_id' => 401,
            'branch_id' => $this->branchMks->id,
            'maintenance_type' => 'Tune Up',
            'due_date' => now()->addDays(10)->format('Y-m-d'),
        ])->assertForbidden();

        // Admin MKS tidak bisa buat jadwal untuk cabang GWA
        $this->actingAs($adminMks)->post('/maintenance/schedules', [
            'vehicle_id' => 401,
            'branch_id' => $this->branchGwa->id,
            'maintenance_type' => 'Tune Up',
            'due_date' => now()->addDays(10)->format('Y-m-d'),
        ])->assertForbidden();

        // Admin MKS buat sparepart, jadwal, dan work order untuk teknisi MKS
        $this->actingAs($adminMks)->post('/maintenance/spare-parts', [
            'part_code' => 'BRK-01',
            'name' => 'Kampas Rem Depan',
            'unit' => 'set',
            'default_unit_cost' => 120000,
        ])->assertRedirect();

        $part = SparePart::where('part_code', 'BRK-01')->firstOrFail();

        $this->actingAs($adminMks)->post('/maintenance/work-orders', [
            'vehicle_id' => 401,
            'branch_id' => $this->branchMks->id,
            'maintenance_type' => 'corrective',
            'title' => 'Ganti Kampas Rem',
            'priority' => 'high',
            'assigned_technician_id' => $teknisiMks->id,
            'labor_cost' => 50000,
        ])->assertRedirect();

        $wo = MaintenanceWorkOrder::firstOrFail();

        // Teknisi cabang lain ditolak
        $this->actingAs($teknisiGwa)->post("/maintenance/work-orders/{$wo->id}/start")->assertForbidden();

        // Teknisi MKS bisa start, tambah sparepart, complete, tapi tidak bisa verify
        $this->actingAs($teknisiMks)->post("/maintenance/work-orders/{$wo->id}/start")->assertRedirect();
        $this->actingAs($teknisiMks)->post("/maintenance/work-orders/{$wo->id}/spare-parts", [
            'spare_part_id' => $part->id,
            'quantity' => 1,
        ])->assertRedirect();
        $this->actingAs($teknisiMks)->post("/maintenance/work-orders/{$wo->id}/complete", [
            'labor_cost' => 60000,
            'result_notes' => 'Kampas baru terpasang',
        ])->assertRedirect();

        $this->actingAs($teknisiMks)->post("/maintenance/work-orders/{$wo->id}/verify", [
            'inspection_passed' => true,
        ])->assertForbidden();

        // Admin MKS melakukan verifikasi
        $this->actingAs($adminMks)->post("/maintenance/work-orders/{$wo->id}/verify", [
            'inspection_passed' => true,
            'notes' => 'Pengereman normal',
        ])->assertRedirect();

        $this->assertSame(WorkOrderStatus::Verified, $wo->fresh()->status);
        $this->assertSame('180000.00', $wo->fresh()->total_cost);
    }
}
