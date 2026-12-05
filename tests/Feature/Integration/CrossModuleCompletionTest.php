<?php

namespace Tests\Feature\Integration;

use App\Models\User;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Maintenance\Events\MaintenanceScheduleDue;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Monitoring\Events\GeofenceEventDetected;
use App\Modules\Monitoring\Models\Geofence;
use App\Modules\Monitoring\Models\GeofenceEvent;
use App\Modules\Monitoring\Models\GpsDevice;
use App\Modules\Monitoring\Models\VehicleLocation;
use App\Modules\Notification\Enums\NotificationEventCode;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class CrossModuleCompletionTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    public function test_geofence_exited_and_maintenance_due_events_create_notifications(): void
    {
        $this->seed(RolePermissionSeeder::class);

        $branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar', 'is_active' => true]);

        $admin = User::factory()->create(['status' => 'active']);
        $admin->assignRole(RoleName::AdminRental->value);
        $admin->branches()->attach($branch->id, ['is_primary' => true]);

        $teknisi = User::factory()->create(['status' => 'active']);
        $teknisi->assignRole(RoleName::Teknisi->value);
        $teknisi->branches()->attach($branch->id, ['is_primary' => true]);

        $vehicle = $this->makeOperationalVehicle($branch);

        $device = GpsDevice::create([
            'provider_code' => 'movara_sim',
            'device_uid' => 'GPS-TEST-1',
            'vehicle_id' => $vehicle->id,
            'branch_id' => $branch->id,
            'status' => 'active',
        ]);

        $geofence = Geofence::create([
            'branch_id' => $branch->id,
            'name' => 'Area Makassar',
            'geometry_geojson' => ['type' => 'Polygon', 'coordinates' => [[[119.38, -5.20], [119.50, -5.20], [119.50, -5.08], [119.38, -5.08], [119.38, -5.20]]]],
            'is_active' => true,
        ]);

        $location = VehicleLocation::create([
            'vehicle_id' => $vehicle->id,
            'gps_device_id' => $device->id,
            'branch_id' => $branch->id,
            'latitude' => -5.25,
            'longitude' => 119.55,
            'source_timestamp' => now(),
            'received_at' => now(),
            'is_simulated' => true,
        ]);

        $gfEvent = GeofenceEvent::create([
            'vehicle_id' => $vehicle->id,
            'branch_id' => $branch->id,
            'geofence_id' => $geofence->id,
            'vehicle_location_id' => $location->id,
            'event_type' => 'exited',
            'latitude' => -5.25,
            'longitude' => 119.55,
            'detected_at' => now(),
            'is_simulated' => true,
        ]);

        GeofenceEventDetected::dispatch($gfEvent);

        $this->assertDatabaseHas('notifications', [
            'recipient_user_id' => $admin->id,
            'event_code' => NotificationEventCode::GeofenceExited->value,
        ]);

        $schedule = MaintenanceSchedule::create([
            'vehicle_id' => $vehicle->id,
            'branch_id' => $branch->id,
            'maintenance_type' => 'Servis 10.000 km',
            'due_date' => now()->subDay(),
            'status' => 'due',
        ]);

        MaintenanceScheduleDue::dispatch($schedule, 'due_date_reached');

        $this->assertDatabaseHas('notifications', [
            'recipient_user_id' => $teknisi->id,
            'event_code' => NotificationEventCode::MaintenanceDue->value,
        ]);
    }

    public function test_cross_module_ui_props_are_exposed_for_reservations_fleet_and_customer_portal(): void
    {
        $this->seed(RolePermissionSeeder::class);

        $branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar', 'is_active' => true]);

        $admin = User::factory()->create(['status' => 'active']);
        $admin->assignRole(RoleName::AdminRental->value);
        $admin->branches()->attach($branch->id, ['is_primary' => true]);

        $customerUser = User::factory()->create(['status' => 'active']);
        $customerUser->assignRole(RoleName::Customer->value);
        $customer = $this->makeVerifiedCustomer($customerUser);

        $vehicle = $this->makeOperationalVehicle($branch);

        $confirmedRes = Reservation::create([
            'booking_code' => 'RSV-READY-01',
            'customer_id' => $customer->id,
            'vehicle_id' => $vehicle->id,
            'branch_id' => $branch->id,
            'start_at' => now()->addHour(),
            'end_at' => now()->addDays(2),
            'status' => ReservationStatus::Confirmed,
            'created_by' => $customerUser->id,
        ]);

        $this->actingAs($admin)
            ->get('/reservations')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('reservations/index')
                ->where('reservations.0.id', $confirmedRes->id)
                ->where('reservations.0.can_pickup', true)
            );

        $this->actingAs($admin)
            ->get("/fleet/vehicles/{$vehicle->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('fleet/vehicles/show')
                ->where('can.change_status', true)
                ->has('statuses', 3)
            );

        $doneRes = Reservation::create([
            'booking_code' => 'RSV-DONE-01',
            'customer_id' => $customer->id,
            'vehicle_id' => $vehicle->id,
            'branch_id' => $branch->id,
            'start_at' => now()->subDays(5),
            'end_at' => now()->subDays(3),
            'status' => ReservationStatus::Confirmed,
            'created_by' => $customerUser->id,
        ]);

        RentalTransaction::create([
            'rental_code' => 'RNT-CUST-01',
            'reservation_id' => $doneRes->id,
            'vehicle_id' => $vehicle->id,
            'customer_id' => $customer->id,
            'branch_id' => $branch->id,
            'return_branch_id' => $branch->id,
            'status' => RentalStatus::Completed,
            'scheduled_start_at' => $doneRes->start_at,
            'scheduled_end_at' => $doneRes->end_at,
            'picked_up_at' => $doneRes->start_at,
            'returned_at' => $doneRes->end_at,
            'completed_at' => $doneRes->end_at,
            'start_odometer_km' => 10000,
            'end_odometer_km' => 10200,
        ]);

        Invoice::create([
            'invoice_number' => 'INV-CUST-01',
            'customer_id' => $customer->id,
            'reservation_id' => $doneRes->id,
            'branch_id' => $branch->id,
            'subtotal' => 1000000,
            'discount_total' => 0,
            'additional_charges' => 0,
            'total_amount' => 1000000,
            'currency' => 'IDR',
            'status' => InvoiceStatus::Paid,
            'issued_at' => now()->subDays(5),
            'paid_at' => now()->subDays(5),
        ]);

        $this->actingAs($customerUser)
            ->get('/customer/profile')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('customer/profile')
                ->where('rentals.0.rental_code', 'RNT-CUST-01')
                ->where('invoices.0.invoice_number', 'INV-CUST-01')
            );
    }
}
