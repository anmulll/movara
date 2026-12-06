<?php

namespace Tests\Feature\Billing;

use App\Models\User;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Exceptions\BillingException;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;
use App\Modules\Billing\Services\CreateInvoiceForReservation;
use App\Modules\Billing\Services\CreatePaymentRequest;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Pricing\Services\PriceSnapshotService;
use App\Modules\Pricing\Services\PricingCalculator;
use App\Modules\Pricing\Support\PriceInput;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Services\CreateReservation;
use Database\Seeders\PricingRiskDraftSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class PaymentCheckoutTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $branchMks;

    private Branch $branchGwa;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolePermissionSeeder::class, PricingRiskDraftSeeder::class]);
        $this->branchMks = Branch::create(['code' => 'MKS', 'name' => 'Makassar', 'is_active' => true]);
        $this->branchGwa = Branch::create(['code' => 'GWA', 'name' => 'Gowa', 'is_active' => true]);

        config([
            'doku.env' => 'sandbox',
            'doku.client_id' => 'BRN-TEST-CLIENT',
            'doku.secret_key' => 'SK-TEST-SECRET-KEY-12345',
            'doku.base_url' => 'https://api-sandbox.doku.com',
        ]);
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

    private function makeReservation(User $actor, ?string $quotedTotal = '500000.00', ?Branch $branch = null): Reservation
    {
        $branch ??= $this->branchMks;
        $verifiedCustomer = $this->makeVerifiedCustomer();
        $vehicle = $this->makeOperationalVehicle($branch, $quotedTotal === null ? '0.00' : '500000.00');

        $reservation = app(CreateReservation::class)->handle(
            customerId: $verifiedCustomer->id,
            vehicleId: $vehicle->id,
            pickupBranchId: $branch->id,
            returnBranchId: $branch->id,
            start: now()->addDay(),
            end: now()->addDays(3),
            actorId: $actor->id,
        );

        if ($quotedTotal !== null) {
            $reservation->update(['quoted_total' => $quotedTotal, 'currency' => 'IDR']);
        }

        return $reservation->fresh();
    }

    public function test_create_invoice_from_reservation_price_snapshot_and_prevent_duplicates(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        $reservation = $this->makeReservation($customer, null);

        $ruleSet = PricingRuleSet::firstOrFail();
        $breakdown = app(PricingCalculator::class)->calculate(
            new PriceInput(
                basePricePerDay: '300000',
                start: $reservation->start_at->toImmutable(),
                end: $reservation->end_at->toImmutable(),
                membershipDiscountRate: '0.10',
                additionalCharges: ['driver' => '50000'],
            ),
            $ruleSet,
        );
        app(PriceSnapshotService::class)->store($reservation, $breakdown, $ruleSet, $customer->id);
        $reservation->refresh();

        $invoice1 = app(CreateInvoiceForReservation::class)->handle($reservation->id, $customer->id);
        $invoice2 = app(CreateInvoiceForReservation::class)->handle($reservation->id, $customer->id);

        $this->assertSame($invoice1->id, $invoice2->id);
        $this->assertStringStartsWith('INV-', $invoice1->invoice_number);
        $this->assertSame(InvoiceStatus::Unpaid, $invoice1->status);
        $this->assertSame($reservation->quoted_total, $invoice1->total_amount);
        $this->assertGreaterThanOrEqual(5, $invoice1->items()->count());
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'billing.invoice.create',
            'module' => 'billing',
            'record_id' => $invoice1->id,
        ]);
    }

    public function test_create_invoice_rejects_missing_amount_or_cancelled_reservation(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        $noPrice = $this->makeReservation($customer, null);

        $this->expectException(BillingException::class);
        try {
            app(CreateInvoiceForReservation::class)->handle($noPrice->id, $customer->id);
        } finally {
            $cancelled = $this->makeReservation($customer, '350000.00');
            $cancelled->update(['status' => ReservationStatus::Cancelled]);
            try {
                app(CreateInvoiceForReservation::class)->handle($cancelled->id, $customer->id);
                $this->fail('Reservasi yang dibatalkan seharusnya ditolak.');
            } catch (BillingException $e) {
                $this->assertStringContainsString('tidak dapat dibuatkan invoice', $e->getMessage());
            }
        }
    }

    public function test_create_payment_request_calls_doku_checkout_and_expires_previous_pending_attempt(): void
    {
        Http::fake([
            'https://api-sandbox.doku.com/checkout/v1/payment' => Http::sequence()
                ->push([
                    'response' => [
                        'order' => ['invoice_number' => 'ORD-1', 'session_id' => 'SESS-001'],
                        'payment' => ['url' => 'https://checkout-sandbox.doku.com/pay/token-1', 'token_id' => 'TOK-001'],
                    ],
                ], 200)
                ->push([
                    'response' => [
                        'order' => ['invoice_number' => 'ORD-2', 'session_id' => 'SESS-002'],
                        'payment' => ['url' => 'https://checkout-sandbox.doku.com/pay/token-2', 'token_id' => 'TOK-002'],
                    ],
                ], 200),
        ]);

        $customer = $this->userWithRole(RoleName::Customer);
        $reservation = $this->makeReservation($customer, '750000.00');
        $invoice = app(CreateInvoiceForReservation::class)->handle($reservation->id, $customer->id);

        $svc = app(CreatePaymentRequest::class);
        $attempt1 = $svc->handle($invoice->id, $customer->name, $customer->email, 'https://movara.test/return', null, $customer->id);

        $this->assertStringStartsWith('MVR-PAY-', $attempt1->merchant_order_id);
        $this->assertSame(PaymentStatus::Pending, $attempt1->status);
        $this->assertSame('https://checkout-sandbox.doku.com/pay/token-1', $attempt1->payment_url);
        $this->assertSame('TOK-001', $attempt1->provider_reference);
        $this->assertSame('750000.00', $attempt1->amount);

        // Retry: attempt1 harus berubah menjadi EXPIRED dan attempt2 menjadi PENDING baru
        $attempt2 = $svc->handle($invoice->id, $customer->name, $customer->email, 'https://movara.test/return', null, $customer->id);
        $this->assertNotSame($attempt1->merchant_order_id, $attempt2->merchant_order_id);
        $this->assertSame(PaymentStatus::Expired, $attempt1->fresh()->status);
        $this->assertSame(PaymentStatus::Pending, $attempt2->status);

        Http::assertSent(function ($request) {
            return $request->hasHeader('Client-Id', 'BRN-TEST-CLIENT')
                && $request->hasHeader('Request-Id')
                && $request->hasHeader('Request-Timestamp')
                && str_starts_with($request->header('Signature')[0] ?? '', 'HMACSHA256=');
        });
    }

    public function test_doku_gateway_failure_marks_attempt_as_failed_and_does_not_leak_secret(): void
    {
        Http::fake([
            'https://api-sandbox.doku.com/checkout/v1/payment' => Http::response([
                'error' => ['message' => 'Invalid merchant configuration'],
            ], 400),
        ]);

        $customer = $this->userWithRole(RoleName::Customer);
        $reservation = $this->makeReservation($customer, '450000.00');
        $invoice = app(CreateInvoiceForReservation::class)->handle($reservation->id, $customer->id);

        try {
            app(CreatePaymentRequest::class)->handle($invoice->id, $customer->name, $customer->email, 'https://movara.test/return', null, $customer->id);
            $this->fail('Seharusnya melempar BillingException saat DOKU gagal.');
        } catch (BillingException $e) {
            $this->assertStringNotContainsString('SK-TEST-SECRET-KEY-12345', $e->getMessage());
        }

        $payment = Payment::where('invoice_id', $invoice->id)->firstOrFail();
        $this->assertSame(PaymentStatus::Failed, $payment->status);
        $this->assertSame(InvoiceStatus::Unpaid, $invoice->fresh()->status);
    }

    public function test_browser_return_url_never_marks_payment_or_invoice_as_paid(): void
    {
        Http::fake([
            'https://api-sandbox.doku.com/checkout/v1/payment' => Http::response([
                'response' => [
                    'payment' => ['url' => 'https://checkout-sandbox.doku.com/pay/token-99', 'token_id' => 'TOK-099'],
                ],
            ], 200),
        ]);

        $customer = $this->userWithRole(RoleName::Customer);
        $reservation = $this->makeReservation($customer, '600000.00');
        $invoice = app(CreateInvoiceForReservation::class)->handle($reservation->id, $customer->id);
        $payment = app(CreatePaymentRequest::class)->handle($invoice->id, $customer->name, $customer->email, 'https://movara.test/return', null, $customer->id);

        $this->actingAs($customer)
            ->get("/billing/payments/return?invoice={$invoice->id}&order_id={$payment->merchant_order_id}&status=SUCCESS")
            ->assertOk();

        $this->assertSame(PaymentStatus::Pending, $payment->fresh()->status);
        $this->assertSame(InvoiceStatus::Unpaid, $invoice->fresh()->status);
        $this->assertNull($payment->fresh()->verified_at);
    }

    public function test_billing_http_flow_and_rbac_branch_authorization(): void
    {
        Http::fake([
            'https://api-sandbox.doku.com/checkout/v1/payment' => Http::response([
                'response' => [
                    'payment' => ['url' => 'https://checkout-sandbox.doku.com/pay/token-http', 'token_id' => 'TOK-HTTP'],
                ],
            ], 200),
        ]);

        $customer1 = $this->userWithRole(RoleName::Customer);
        $customer2 = $this->userWithRole(RoleName::Customer);
        $financeMks = $this->userWithRole(RoleName::FinanceStaff, $this->branchMks);
        $financeGwa = $this->userWithRole(RoleName::FinanceStaff, $this->branchGwa);
        $teknisi = $this->userWithRole(RoleName::Teknisi, $this->branchMks);
        $sysadmin = $this->userWithRole(RoleName::SystemAdministrator);

        $reservation = $this->makeReservation($customer1, '550000.00', $this->branchMks);

        // Customer1 membuat invoice dari reservasi miliknya lalu membuat payment DOKU
        $this->actingAs($customer1)
            ->post("/reservations/{$reservation->id}/invoice")
            ->assertRedirect();

        $invoice = Invoice::where('reservation_id', $reservation->id)->firstOrFail();

        $this->actingAs($customer1)->get('/billing/invoices')->assertOk();
        $this->actingAs($customer1)->get("/billing/invoices/{$invoice->id}")->assertOk();

        $this->actingAs($customer1)
            ->post("/billing/invoices/{$invoice->id}/payments")
            ->assertRedirect('https://checkout-sandbox.doku.com/pay/token-http');

        // Customer2 tidak boleh mengakses atau membayar invoice Customer1
        $this->actingAs($customer2)->get("/billing/invoices/{$invoice->id}")->assertForbidden();
        $this->actingAs($customer2)->post("/billing/invoices/{$invoice->id}/payments")->assertForbidden();
        $this->actingAs($customer2)->post("/reservations/{$reservation->id}/invoice")->assertForbidden();

        // Finance Makassar bisa melihat; Finance Gowa ditolak karena beda cabang
        $this->actingAs($financeMks)->get('/billing/invoices')->assertOk();
        $this->actingAs($financeMks)->get("/billing/invoices/{$invoice->id}")->assertOk();
        $this->actingAs($financeGwa)->get("/billing/invoices/{$invoice->id}")->assertForbidden();

        // Teknisi dan SystemAdministrator tidak boleh mengakses billing
        $this->actingAs($teknisi)->get('/billing/invoices')->assertForbidden();
        $this->actingAs($sysadmin)->get('/billing/invoices')->assertForbidden();
    }
}
