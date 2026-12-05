<?php

namespace Tests\Feature\Integration;

use App\Models\User;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Services\CreateInvoiceForReservation;
use App\Modules\Billing\Services\CreatePaymentRequest;
use App\Modules\Billing\Services\ProcessDokuNotification;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Identity\Enums\MembershipStatus;
use App\Modules\Identity\Models\CustomerMembership;
use App\Modules\Identity\Models\MembershipLevel;
use App\Modules\Intelligence\Services\BiDashboardService;
use App\Modules\Maintenance\Services\PredictiveMaintenanceService;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Services\CompleteRental;
use App\Modules\Rental\Services\ReturnRental;
use App\Modules\Rental\Services\StartRental;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Services\CreateReservation;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

/**
 * Menguji alur End-to-End lintas modul yang sudah terintegrasi (sampai status CONFIRMED + BI + Predictive):
 * DemoSeeder -> Customer + Membership -> Vehicle -> Booking (Pricing + Risk) -> Invoice -> DOKU -> Webhook PAID -> BI & Predictive.
 */
class EndToEndCoreFlowTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    public function test_demo_seeder_populates_ready_to_use_dataset(): void
    {
        $this->seed(DemoSeeder::class);

        $this->assertDatabaseHas('users', ['email' => 'customer@movara.test']);
        $this->assertDatabaseHas('users', ['email' => 'owner@movara.test']);
        $this->assertDatabaseHas('pricing_rule_sets', ['code' => 'default', 'is_active' => true]);
        $this->assertDatabaseHas('risk_rule_sets', ['code' => 'default', 'is_active' => true]);
        $this->assertGreaterThanOrEqual(1, \App\Modules\Identity\Models\Customer::count());
        $this->assertGreaterThanOrEqual(1, \App\Modules\Fleet\Models\Vehicle::count());
    }

    public function test_end_to_end_booking_to_doku_confirmed_and_bi_analytics(): void
    {
        $this->seed(DemoSeeder::class);
        config([
            'doku.env' => 'sandbox',
            'doku.client_id' => 'BRN-E2E-CLIENT',
            'doku.secret_key' => 'SK-E2E-SECRET-KEY',
            'doku.base_url' => 'https://api-sandbox.doku.com',
        ]);

        $branch = Branch::where('code', 'MKS')->firstOrFail();
        $owner = User::where('email', 'owner@movara.test')->firstOrFail();
        $customerUser = User::where('email', 'customer@movara.test')->firstOrFail();
        $customer = $customerUser->customer()->firstOrFail();

        $gold = MembershipLevel::where('code', 'GOLD')->first()
            ?? MembershipLevel::create(['code' => 'GOLD', 'name' => 'Gold', 'discount_rate' => '10.00', 'is_active' => true]);

        CustomerMembership::create([
            'customer_id' => $customer->id,
            'membership_level_id' => $gold->id,
            'valid_from' => now()->subDay(),
            'status' => MembershipStatus::Active,
        ]);

        $vehicle = $this->makeOperationalVehicle($branch, '500000.00');

        // 1. Booking (otomatis Pricing Snapshot + Risk Assessment)
        $reservation = app(CreateReservation::class)->handle(
            customerId: $customer->id,
            vehicleId: $vehicle->id,
            pickupBranchId: $branch->id,
            returnBranchId: $branch->id,
            start: now()->addDay()->startOfHour(),
            end: now()->addDays(3)->startOfHour(),
            actorId: $customerUser->id,
        );

        $this->assertSame(ReservationStatus::PendingPayment, $reservation->status);
        $this->assertNotNull($reservation->quoted_total);

        // 2. Invoice + DOKU Checkout request
        $invoice = app(CreateInvoiceForReservation::class)->handle($reservation->id, $customerUser->id);

        Http::fake([
            'https://api-sandbox.doku.com/checkout/v1/payment' => Http::response([
                'response' => ['payment' => ['url' => 'https://checkout-sandbox.doku.com/e2e', 'token_id' => 'TOK-E2E']],
            ], 200),
        ]);

        $payment = app(CreatePaymentRequest::class)->handle(
            $invoice->id,
            $customerUser->name,
            $customerUser->email,
            'https://movara.test/billing/payments/return',
            null,
            $customerUser->id,
        );

        // 3. Simulasi HTTP Notification DOKU terverifikasi + uji duplikat idempoten
        $payloadArray = [
            'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => (int) $invoice->total_amount],
            'transaction' => ['status' => 'SUCCESS', 'original_request_id' => 'DOKU-EVT-E2E-1'],
        ];
        $rawBody = json_encode($payloadArray, JSON_THROW_ON_ERROR);
        $requestId = 'REQ-E2E-1';
        $timestamp = now()->utc()->format('Y-m-d\TH:i:s\Z');
        $digest = base64_encode(hash('sha256', $rawBody, true));
        $stringToSign = "Client-Id:BRN-E2E-CLIENT\nRequest-Id:{$requestId}\nRequest-Timestamp:{$timestamp}\nRequest-Target:/webhooks/doku/notification\nDigest:{$digest}";
        $signature = 'HMACSHA256='.base64_encode(hash_hmac('sha256', $stringToSign, 'SK-E2E-SECRET-KEY', true));

        $headers = [
            'client-id' => 'BRN-E2E-CLIENT',
            'request-id' => $requestId,
            'request-timestamp' => $timestamp,
            'signature' => $signature,
        ];

        $processor = app(ProcessDokuNotification::class);
        $processor->handle($rawBody, $headers, '/webhooks/doku/notification');
        $processor->handle($rawBody, $headers, '/webhooks/doku/notification'); // duplikat

        $this->assertSame(PaymentStatus::Paid, $payment->fresh()->status);
        $this->assertSame(InvoiceStatus::Paid, $invoice->fresh()->status);
        $this->assertSame(ReservationStatus::Confirmed, $reservation->fresh()->status);

        // 4. Rental Lifecycle penuh: Pickup -> Active -> Return + Inspection -> Completed
        $admin = User::where('email', 'admin@movara.test')->firstOrFail();
        $startOdo = (int) $vehicle->odometer_km;
        $rental = app(StartRental::class)->handle($reservation->fresh(), [
            'odometer_km' => $startOdo,
            'condition' => VehicleCondition::Good,
        ], $admin->id);

        $this->assertSame(RentalStatus::Active, $rental->status);
        $this->assertSame(VehicleStatus::Rented, $vehicle->fresh()->status);

        $rental = app(ReturnRental::class)->handle($rental, [
            'odometer_km' => $startOdo + 150,
            'condition' => VehicleCondition::Good,
        ], $admin->id);

        $this->assertSame(RentalStatus::Returned, $rental->status);

        $rental = app(CompleteRental::class)->handle($rental, $admin->id, 'Selesai tanpa kendala');
        $this->assertSame(RentalStatus::Completed, $rental->status);
        $this->assertSame(VehicleStatus::Available, $vehicle->fresh()->status);

        // 5. BI Dashboard & Predictive Maintenance membaca hasil transaksi nyata
        $bi = app(BiDashboardService::class)->build($owner, now()->startOfMonth(), now()->endOfMonth());
        $this->assertSame((float) $invoice->total_amount, $bi['revenue']['total']);
        $this->assertSame(100.0, $bi['reservations']['completion_rate_pct']);

        $prediction = app(PredictiveMaintenanceService::class)->evaluateVehicle($vehicle, $owner);
        $this->assertSame('rule_baseline_v1', $prediction->model_version);
    }
}
