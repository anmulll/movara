<?php

namespace Tests\Feature\Monitoring;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Monitoring\Enums\GeofenceEventType;
use App\Modules\Monitoring\Enums\GpsDeviceStatus;
use App\Modules\Monitoring\Events\GeofenceEventDetected;
use App\Modules\Monitoring\Exceptions\MonitoringException;
use App\Modules\Monitoring\Models\GeofenceEvent;
use App\Modules\Monitoring\Models\VehicleLocation;
use App\Modules\Monitoring\Services\GeofenceService;
use App\Modules\Monitoring\Services\GpsDeviceService;
use App\Modules\Monitoring\Services\GpsIngestionService;
use App\Modules\Monitoring\Services\VehicleTrackingQueryService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class MonitoringTest extends TestCase
{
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

    public function test_unknown_device_and_invalid_coordinates_are_rejected_and_duplicate_payload_is_deduplicated(): void
    {
        $admin = $this->userWithRole(RoleName::AdminRental, $this->branchMks);
        $devices = app(GpsDeviceService::class);
        $ingestion = app(GpsIngestionService::class);

        $devices->register([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-001',
            'vehicle_id' => 101,
            'branch_id' => $this->branchMks->id,
        ], $admin);

        // Device tidak dikenal ditolak & dicatat audit
        try {
            $ingestion->ingest([
                'provider_code' => 'generic_json',
                'device_uid' => 'UNKNOWN-999',
                'latitude' => -5.1477,
                'longitude' => 119.4327,
                'source_timestamp' => now()->toIso8601String(),
            ]);
            $this->fail('Seharusnya menolak device tidak dikenal');
        } catch (MonitoringException $e) {
            $this->assertStringContainsString('tidak dikenal', $e->getMessage());
        }
        $this->assertDatabaseHas('audit_logs', ['action' => 'monitoring.gps.unknown_device', 'module' => 'monitoring']);

        // Koordinat tidak valid ditolak
        try {
            $ingestion->ingest([
                'provider_code' => 'generic_json',
                'device_uid' => 'DEV-001',
                'latitude' => 95.0,
                'longitude' => 119.4327,
                'source_timestamp' => now()->toIso8601String(),
            ]);
            $this->fail('Seharusnya menolak latitude > 90');
        } catch (MonitoringException $e) {
            $this->assertStringContainsString('luar rentang', $e->getMessage());
        }

        // Payload valid dan deduplikasi payload identik
        $ts = now()->subMinute()->toIso8601String();
        $first = $ingestion->ingest([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-001',
            'latitude' => -5.1477,
            'longitude' => 119.4327,
            'speed' => 42.5,
            'source_timestamp' => $ts,
        ]);

        $duplicate = $ingestion->ingest([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-001',
            'latitude' => -5.1477,
            'longitude' => 119.4327,
            'speed' => 42.5,
            'source_timestamp' => $ts,
        ]);

        $this->assertSame($first->id, $duplicate->id);
        $this->assertSame(1, VehicleLocation::count());
    }

    public function test_stale_detection_and_simulated_data_labeling(): void
    {
        $admin = $this->userWithRole(RoleName::AdminRental, $this->branchMks);
        $devices = app(GpsDeviceService::class);
        $ingestion = app(GpsIngestionService::class);
        $tracking = app(VehicleTrackingQueryService::class);

        $devices->register([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-NODATA',
            'vehicle_id' => 201,
            'branch_id' => $this->branchMks->id,
        ], $admin);

        $devices->register([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-STALE',
            'vehicle_id' => 202,
            'branch_id' => $this->branchMks->id,
        ], $admin);

        $devices->register([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-FRESH',
            'vehicle_id' => 203,
            'branch_id' => $this->branchMks->id,
        ], $admin);

        $ingestion->ingest([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-STALE',
            'latitude' => -5.14,
            'longitude' => 119.43,
            'source_timestamp' => now()->subMinutes(30)->toIso8601String(),
        ]);

        $ingestion->ingest([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-FRESH',
            'latitude' => -5.15,
            'longitude' => 119.44,
            'speed' => 35,
            'source_timestamp' => now()->subMinutes(2)->toIso8601String(),
        ], isSimulated: true);

        $snapshots = $tracking->latestSnapshotsForUser($admin)->keyBy('vehicle_id');

        $this->assertFalse($snapshots[201]['has_location']);
        $this->assertSame('no_data', $snapshots[201]['freshness_status']);

        $this->assertTrue($snapshots[202]['is_stale']);
        $this->assertSame('stale', $snapshots[202]['freshness_status']);

        $this->assertFalse($snapshots[203]['is_stale']);
        $this->assertSame('actual', $snapshots[203]['freshness_status']);
        $this->assertTrue($snapshots[203]['is_simulated']);
    }

    public function test_geofence_enter_exit_and_no_consecutive_duplicate_events(): void
    {
        Event::fake([GeofenceEventDetected::class]);

        $admin = $this->userWithRole(RoleName::AdminRental, $this->branchMks);
        $devices = app(GpsDeviceService::class);
        $geofences = app(GeofenceService::class);
        $ingestion = app(GpsIngestionService::class);

        $devices->register([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-GF-01',
            'vehicle_id' => 301,
            'branch_id' => $this->branchMks->id,
        ], $admin);

        // Polygon kotak sekitar Makassar (-5.18..-5.11, 119.40..119.47)
        $geofences->create([
            'branch_id' => $this->branchMks->id,
            'name' => 'Zona Makassar Inti',
            'geometry_geojson' => [
                'type' => 'Polygon',
                'coordinates' => [[
                    [119.40, -5.18],
                    [119.47, -5.18],
                    [119.47, -5.11],
                    [119.40, -5.11],
                    [119.40, -5.18],
                ]],
            ],
        ], $admin);

        // 1. Titik pertama di dalam -> entered
        $ingestion->ingest([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-GF-01',
            'latitude' => -5.145,
            'longitude' => 119.435,
            'source_timestamp' => now()->subMinutes(10)->toIso8601String(),
        ]);

        // 2. Titik kedua masih di dalam -> tidak ada event duplikat
        $ingestion->ingest([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-GF-01',
            'latitude' => -5.146,
            'longitude' => 119.436,
            'source_timestamp' => now()->subMinutes(8)->toIso8601String(),
        ]);

        // 3. Titik ketiga keluar area -> exited
        $ingestion->ingest([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-GF-01',
            'latitude' => -5.250,
            'longitude' => 119.550,
            'source_timestamp' => now()->subMinutes(5)->toIso8601String(),
        ]);

        // 4. Titik keempat masih di luar -> tidak ada exited duplikat
        $ingestion->ingest([
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-GF-01',
            'latitude' => -5.260,
            'longitude' => 119.560,
            'source_timestamp' => now()->subMinutes(2)->toIso8601String(),
        ]);

        $events = GeofenceEvent::orderBy('id')->get();
        $this->assertCount(2, $events);
        $this->assertSame(GeofenceEventType::Entered, $events[0]->event_type);
        $this->assertSame(GeofenceEventType::Exited, $events[1]->event_type);
        Event::assertDispatchedTimes(GeofenceEventDetected::class, 2);
    }

    public function test_gps_ingest_endpoint_token_and_rbac_branch_scope_http(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        $teknisi = $this->userWithRole(RoleName::Teknisi, $this->branchMks);
        $owner = $this->userWithRole(RoleName::Owner);
        $adminMks = $this->userWithRole(RoleName::AdminRental, $this->branchMks);

        // Unauthorized roles ditolak
        $this->actingAs($customer)->get('/monitoring')->assertForbidden();
        $this->actingAs($teknisi)->get('/monitoring')->assertForbidden();

        // Owner hanya bisa read-only
        $this->actingAs($owner)->get('/monitoring')->assertOk();
        $this->actingAs($owner)->post('/monitoring/devices', [
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-OWN',
            'vehicle_id' => 401,
            'branch_id' => $this->branchMks->id,
        ])->assertForbidden();

        // Admin MKS ditolak mendaftarkan device untuk cabang GWA
        $this->actingAs($adminMks)->post('/monitoring/devices', [
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-GWA',
            'vehicle_id' => 402,
            'branch_id' => $this->branchGwa->id,
        ])->assertForbidden();

        // Admin MKS mendaftarkan device MKS dan menjalankan simulator via HTTP
        $this->actingAs($adminMks)->post('/monitoring/devices', [
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-MKS-1',
            'vehicle_id' => 401,
            'branch_id' => $this->branchMks->id,
            'is_simulated' => true,
        ])->assertRedirect();

        $this->actingAs($adminMks)->post('/monitoring/simulate', [
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-MKS-1',
            'latitude' => -5.1477,
            'longitude' => 119.4327,
            'speed' => 50,
        ])->assertRedirect();

        $this->assertDatabaseHas('vehicle_locations', [
            'vehicle_id' => 401,
            'is_simulated' => true,
        ]);

        // Endpoint ingest eksternal
        config(['monitoring.ingest_token' => 'secret-gps-token']);
        $this->postJson('/api/monitoring/gps/ingest', [
            'provider_code' => 'generic_json',
            'device_uid' => 'DEV-MKS-1',
            'latitude' => -5.1480,
            'longitude' => 119.4330,
            'source_timestamp' => now()->toIso8601String(),
        ])->assertUnauthorized();

        $this->withHeader('X-Gps-Ingest-Token', 'secret-gps-token')
            ->postJson('/api/monitoring/gps/ingest', [
                'provider_code' => 'generic_json',
                'device_uid' => 'DEV-MKS-1',
                'latitude' => -5.1480,
                'longitude' => 119.4330,
                'source_timestamp' => now()->toIso8601String(),
            ])
            ->assertCreated()
            ->assertJsonPath('status', 'accepted')
            ->assertJsonPath('vehicle_id', 401);

        // Inactive device ditolak saat ingest
        $device = app(\App\Modules\Monitoring\Models\GpsDevice::class)::firstOrFail();
        app(GpsDeviceService::class)->updateStatus($device, GpsDeviceStatus::Inactive, $adminMks);

        $this->withHeader('X-Gps-Ingest-Token', 'secret-gps-token')
            ->postJson('/api/monitoring/gps/ingest', [
                'provider_code' => 'generic_json',
                'device_uid' => 'DEV-MKS-1',
                'latitude' => -5.1490,
                'longitude' => 119.4340,
                'source_timestamp' => now()->addSecond()->toIso8601String(),
            ])
            ->assertUnprocessable();
    }
}
