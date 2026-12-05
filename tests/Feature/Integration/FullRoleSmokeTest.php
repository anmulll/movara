<?php

namespace Tests\Feature\Integration;

use App\Models\User;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Models\Customer;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Models\Reservation;
use Database\Seeders\FullSystemDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FullRoleSmokeTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_seeded_role_pages_render_without_errors(): void
    {
        $this->seed(FullSystemDemoSeeder::class);

        $vehicle = Vehicle::where('vehicle_code', 'MKS-0001')->firstOrFail();
        $pickupRes = Reservation::where('booking_code', 'DEMO-PICKUP')->firstOrFail();
        $activeRental = RentalTransaction::where('reservation_id', Reservation::where('booking_code', 'DEMO-ACTIVE')->firstOrFail()->id)->firstOrFail();
        $invoice = Invoice::where('invoice_number', 'INV-DEMO-001')->firstOrFail();

        $roleRoutes = [
            'customer@movara.test' => [
                '/dashboard',
                '/catalog',
                '/notifications',
                '/customer/profile',
                '/reservations',
                "/reservations/create?vehicle_id={$vehicle->id}&branch_id={$vehicle->branch_id}",
                '/billing/invoices',
                "/billing/invoices/{$invoice->id}",
                '/billing/payments/return',
            ],
            'admin@movara.test' => [
                '/dashboard',
                '/notifications',
                '/admin/customers',
                '/reservations',
                '/reservations/create',
                "/reservations/{$pickupRes->id}/pickup",
                '/rentals',
                "/rentals/{$activeRental->id}",
                "/rentals/{$activeRental->id}/return",
                '/fleet/vehicles',
                '/fleet/vehicles/create',
                "/fleet/vehicles/{$vehicle->id}",
                "/fleet/vehicles/{$vehicle->id}/edit",
                "/fleet/vehicles/{$vehicle->id}/rentals",
                '/fleet/categories',
                '/billing/invoices',
                "/billing/invoices/{$invoice->id}",
                '/pricing',
                '/risk',
                '/maintenance',
                '/predictive-maintenance',
                '/monitoring',
                '/bi',
            ],
            'manager@movara.test' => [
                '/dashboard',
                '/admin/customers',
                '/reservations',
                '/rentals',
                '/fleet/vehicles',
                '/fleet/categories',
                '/billing/invoices',
                '/pricing',
                '/risk',
                '/maintenance',
                '/predictive-maintenance',
                '/monitoring',
                '/bi',
                '/dss',
                '/audit-logs',
            ],
            'finance@movara.test' => [
                '/dashboard',
                '/admin/customers',
                '/reservations',
                '/rentals',
                '/billing/invoices',
                "/billing/invoices/{$invoice->id}",
                '/pricing',
                '/bi',
            ],
            'teknisi@movara.test' => [
                '/dashboard',
                '/fleet/vehicles',
                "/fleet/vehicles/{$vehicle->id}",
                '/rentals',
                '/maintenance',
                '/predictive-maintenance',
            ],
            'owner@movara.test' => [
                '/dashboard',
                '/admin/customers',
                '/reservations',
                '/rentals',
                '/fleet/vehicles',
                '/billing/invoices',
                '/pricing',
                '/risk',
                '/maintenance',
                '/predictive-maintenance',
                '/monitoring',
                '/bi',
                '/dss',
                '/audit-logs',
            ],
            'sysadmin@movara.test' => [
                '/dashboard',
                '/notifications',
                '/admin/rbac',
            ],
        ];

        foreach ($roleRoutes as $email => $routes) {
            $user = User::where('email', $email)->firstOrFail();

            foreach ($routes as $uri) {
                $response = $this->actingAs($user)->get($uri);
                $this->assertSame(
                    200,
                    $response->getStatusCode(),
                    "Expected 200 for {$email} on GET {$uri}, got {$response->getStatusCode()}"
                );
            }
        }
    }

    public function test_key_post_actions_work_on_seeded_dataset(): void
    {
        $this->seed(FullSystemDemoSeeder::class);

        $manager = User::where('email', 'manager@movara.test')->firstOrFail();
        $customer = Customer::query()->firstOrFail();

        // 1. Risk simulation with real customer
        $this->actingAs($manager)
            ->post('/risk/simulate', [
                'customer_id' => $customer->id,
                'multiple_rental_pattern' => 70,
                'identity_inconsistency' => 80,
                'late_return_history' => 40,
                'damage_history' => 20,
                'suspicious_payment' => 60,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        // 2. Risk simulation with non-existent customer returns validation error (not 500!)
        $this->actingAs($manager)
            ->post('/risk/simulate', [
                'customer_id' => 999999,
            ])
            ->assertSessionHasErrors('customer_id');

        // 3. DSS analysis run
        $this->actingAs($manager)
            ->post('/dss/run', [
                'analysis_type' => 'vehicle_acquisition',
                'period_start' => now()->startOfMonth()->toDateString(),
                'period_end' => now()->toDateString(),
            ])
            ->assertRedirect();

        // 4. Predictive maintenance generation
        $this->actingAs($manager)
            ->post('/predictive-maintenance/generate')
            ->assertRedirect()
            ->assertSessionHas('success');

        // 5. Dynamic Pricing draft rule creation
        $this->actingAs($manager)
            ->post('/pricing/rules', [
                'code' => 'default',
                'demand_multiplier' => '1.15',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');
    }
}
