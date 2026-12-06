<?php

namespace Tests\Feature\Billing;

use App\Models\User;
use App\Modules\Audit\Models\AuditLog;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Enums\RefundStatus;
use App\Modules\Billing\Gateways\DokuCheckoutGateway;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;
use App\Modules\Billing\Models\PaymentNotification;
use App\Modules\Billing\Models\Refund;
use App\Modules\Billing\Services\CreateInvoiceForReservation;
use App\Modules\Billing\Services\CreatePaymentRequest;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\ReservationStatusHistory;
use App\Modules\Reservation\Services\CreateReservation;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class DokuWebhookAndRefundTest extends TestCase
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

    private function createPendingPayment(User $customer, string $amount = '500000.00', ?Branch $branch = null): array
    {
        $branch ??= $this->branchMks;
        Http::fake([
            'https://api-sandbox.doku.com/checkout/v1/payment' => Http::response([
                'response' => [
                    'payment' => ['url' => 'https://checkout-sandbox.doku.com/pay/tok-1', 'token_id' => 'TOK-1'],
                ],
            ], 200),
        ]);

        $verifiedCustomer = $this->makeVerifiedCustomer($customer);
        $vehicle = $this->makeOperationalVehicle($branch);

        $reservation = app(CreateReservation::class)->handle(
            customerId: $verifiedCustomer->id,
            vehicleId: $vehicle->id,
            pickupBranchId: $branch->id,
            returnBranchId: $branch->id,
            start: now()->addDay(),
            end: now()->addDays(3),
            actorId: $customer->id,
        );
        $reservation->update(['quoted_total' => $amount, 'currency' => 'IDR']);

        $invoice = app(CreateInvoiceForReservation::class)->handle($reservation->id, $customer->id);
        $payment = app(CreatePaymentRequest::class)->handle(
            $invoice->id,
            $customer->name,
            $customer->email,
            'https://movara.test/billing/payments/return',
            null,
            $customer->id,
        );

        return [$reservation->fresh(), $invoice->fresh(), $payment->fresh()];
    }

    private function postSignedWebhook(array $payload, string $requestId = 'REQ-WH-001', ?string $overrideSignature = null, ?string $overrideClientId = null)
    {
        $rawBody = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $clientId = $overrideClientId ?? 'BRN-TEST-CLIENT';
        $signature = $overrideSignature ?? app(DokuCheckoutGateway::class)->generateSignature(
            clientId: $clientId,
            requestId: $requestId,
            requestTimestamp: $timestamp,
            requestTarget: '/webhooks/doku/notification',
            secretKey: 'SK-TEST-SECRET-KEY-12345',
            rawBody: $rawBody,
        );

        return $this->call(
            method: 'POST',
            uri: '/webhooks/doku/notification',
            server: [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_ACCEPT' => 'application/json',
                'HTTP_CLIENT_ID' => $clientId,
                'HTTP_REQUEST_ID' => $requestId,
                'HTTP_REQUEST_TIMESTAMP' => $timestamp,
                'HTTP_SIGNATURE' => $signature,
            ],
            content: $rawBody,
        );
    }

    public function test_valid_doku_webhook_verifies_payment_invoice_and_confirms_reservation(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        [$reservation, $invoice, $payment] = $this->createPendingPayment($customer, '500000.00');

        $response = $this->postSignedWebhook([
            'order' => [
                'invoice_number' => $payment->merchant_order_id,
                'amount' => 500000,
                'currency' => 'IDR',
            ],
            'transaction' => [
                'status' => 'SUCCESS',
                'original_request_id' => 'DOKU-TX-9001',
            ],
        ], 'REQ-SUCCESS-1');

        $response->assertOk()->assertJson(['status' => 'PROCESSED']);

        $this->assertSame(PaymentStatus::Paid, $payment->fresh()->status);
        $this->assertNotNull($payment->fresh()->verified_at);
        $this->assertSame('DOKU-TX-9001', $payment->fresh()->provider_reference);

        $this->assertSame(InvoiceStatus::Paid, $invoice->fresh()->status);
        $this->assertNotNull($invoice->fresh()->paid_at);

        $this->assertSame(ReservationStatus::Confirmed, $reservation->fresh()->status);
        $this->assertDatabaseHas('reservation_status_histories', [
            'reservation_id' => $reservation->id,
            'new_status' => 'confirmed',
        ]);
        $this->assertDatabaseHas('payment_notifications', [
            'payment_id' => $payment->id,
            'provider_event_key' => 'REQ-SUCCESS-1',
            'signature_valid' => true,
            'processing_status' => 'PROCESSED',
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'billing.payment.verified',
            'record_id' => $payment->id,
        ]);
    }

    public function test_invalid_signature_webhook_is_rejected_and_logged_without_leaking_secret(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        [$reservation, $invoice, $payment] = $this->createPendingPayment($customer, '500000.00');

        $response = $this->postSignedWebhook(
            payload: [
                'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => 500000, 'currency' => 'IDR'],
                'transaction' => ['status' => 'SUCCESS'],
            ],
            requestId: 'REQ-BAD-SIG-1',
            overrideSignature: 'HMACSHA256=TAMPERED_SIGNATURE',
        );

        $response->assertStatus(401);
        $this->assertStringNotContainsString('SK-TEST-SECRET-KEY-12345', $response->getContent());

        $this->assertSame(PaymentStatus::Pending, $payment->fresh()->status);
        $this->assertSame(InvoiceStatus::Unpaid, $invoice->fresh()->status);
        $this->assertSame(ReservationStatus::PendingPayment, $reservation->fresh()->status);

        $notif = PaymentNotification::where('provider_event_key', 'like', 'rejected:REQ-BAD-SIG-1:%')->firstOrFail();
        $this->assertFalse($notif->signature_valid);
        $this->assertSame('REJECTED', $notif->processing_status);
        $this->assertDatabaseHas('audit_logs', ['action' => 'billing.webhook.invalid_signature']);
    }

    public function test_duplicate_webhook_is_idempotent(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        [$reservation, , $payment] = $this->createPendingPayment($customer, '500000.00');

        $payload = [
            'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => 500000, 'currency' => 'IDR'],
            'transaction' => ['status' => 'SUCCESS', 'original_request_id' => 'DOKU-TX-DUP'],
        ];

        $this->postSignedWebhook($payload, 'REQ-DUP-1')->assertOk();
        $this->postSignedWebhook($payload, 'REQ-DUP-1')->assertOk()->assertJson(['status' => 'DUPLICATE_IGNORED']);

        $this->assertSame(1, ReservationStatusHistory::where('reservation_id', $reservation->id)->where('new_status', 'confirmed')->count());
        $this->assertSame(1, AuditLog::where('action', 'billing.payment.verified')->where('record_id', $payment->id)->count());
    }

    public function test_mismatched_amount_and_currency_webhooks_are_rejected(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        [$reservation, $invoice, $payment] = $this->createPendingPayment($customer, '500000.00');

        $this->postSignedWebhook([
            'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => 1000, 'currency' => 'IDR'],
            'transaction' => ['status' => 'SUCCESS'],
        ], 'REQ-BAD-AMT')->assertStatus(422);

        $this->postSignedWebhook([
            'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => 500000, 'currency' => 'USD'],
            'transaction' => ['status' => 'SUCCESS'],
        ], 'REQ-BAD-CUR')->assertStatus(422);

        $this->assertSame(PaymentStatus::Pending, $payment->fresh()->status);
        $this->assertSame(InvoiceStatus::Unpaid, $invoice->fresh()->status);
        $this->assertSame(ReservationStatus::PendingPayment, $reservation->fresh()->status);
        $this->assertSame(2, PaymentNotification::where('payment_id', $payment->id)->where('processing_status', 'REJECTED')->count());
    }

    public function test_out_of_order_webhook_never_downgrades_final_paid_status(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        [$reservation, $invoice, $payment] = $this->createPendingPayment($customer, '500000.00');

        $this->postSignedWebhook([
            'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => 500000, 'currency' => 'IDR'],
            'transaction' => ['status' => 'SUCCESS'],
        ], 'REQ-FIRST-PAID')->assertOk();

        // Callback FAILED/EXPIRED datang terlambat (out-of-order)
        $this->postSignedWebhook([
            'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => 500000, 'currency' => 'IDR'],
            'transaction' => ['status' => 'FAILED'],
        ], 'REQ-LATE-FAILED')->assertOk()->assertJson(['status' => 'IGNORED_OUT_OF_ORDER']);

        $this->assertSame(PaymentStatus::Paid, $payment->fresh()->status);
        $this->assertSame(InvoiceStatus::Paid, $invoice->fresh()->status);
        $this->assertSame(ReservationStatus::Confirmed, $reservation->fresh()->status);
    }

    public function test_sensitive_fields_in_webhook_payload_are_sanitized(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        [, , $payment] = $this->createPendingPayment($customer, '500000.00');

        $this->postSignedWebhook([
            'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => 500000, 'currency' => 'IDR'],
            'transaction' => ['status' => 'SUCCESS'],
            'card_number' => '4111111111111111',
            'token' => 'sensitive-token-abc',
        ], 'REQ-SANITIZE-1')->assertOk();

        $notif = PaymentNotification::where('provider_event_key', 'REQ-SANITIZE-1')->firstOrFail();
        $this->assertSame('[REDACTED]', $notif->sanitized_payload_json['card_number']);
        $this->assertSame('[REDACTED]', $notif->sanitized_payload_json['token']);
    }

    public function test_finance_reconcile_updates_pending_payment_and_enforces_branch_scope(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        $financeMks = $this->userWithRole(RoleName::FinanceStaff, $this->branchMks);
        $financeGwa = $this->userWithRole(RoleName::FinanceStaff, $this->branchGwa);
        [$reservation, $invoice, $payment] = $this->createPendingPayment($customer, '500000.00', $this->branchMks);

        Http::fake([
            "https://api-sandbox.doku.com/orders/v1/status/{$payment->merchant_order_id}" => Http::response([
                'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => 500000, 'currency' => 'IDR'],
                'transaction' => ['status' => 'SUCCESS', 'original_request_id' => 'DOKU-REC-001'],
            ], 200),
        ]);

        $this->actingAs($customer)->post("/billing/payments/{$payment->id}/reconcile")->assertForbidden();
        $this->actingAs($financeGwa)->post("/billing/payments/{$payment->id}/reconcile")->assertForbidden();

        $this->actingAs($financeMks)->post("/billing/payments/{$payment->id}/reconcile")->assertRedirect();

        $this->assertSame(PaymentStatus::Paid, $payment->fresh()->status);
        $this->assertSame(InvoiceStatus::Paid, $invoice->fresh()->status);
        $this->assertSame(ReservationStatus::Confirmed, $reservation->fresh()->status);
    }

    public function test_two_step_refund_workflow_preserves_payment_history_and_enforces_authorization(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        $otherCustomer = $this->userWithRole(RoleName::Customer);
        $financeMks = $this->userWithRole(RoleName::FinanceStaff, $this->branchMks);
        $financeGwa = $this->userWithRole(RoleName::FinanceStaff, $this->branchGwa);

        [, $invoice, $payment] = $this->createPendingPayment($customer, '500000.00', $this->branchMks);

        // Tidak boleh refund saat payment masih PENDING
        $this->actingAs($customer)
            ->post("/billing/payments/{$payment->id}/refunds", ['amount' => 500000, 'reason' => 'Batal sebelum bayar'])
            ->assertSessionHas('error');
        $this->assertSame(0, Refund::count());

        // Verifikasi payment via webhook menjadi PAID
        $this->postSignedWebhook([
            'order' => ['invoice_number' => $payment->merchant_order_id, 'amount' => 500000, 'currency' => 'IDR'],
            'transaction' => ['status' => 'SUCCESS'],
        ], 'REQ-REFUND-PAID')->assertOk();

        // Customer lain ditolak mengajukan refund
        $this->actingAs($otherCustomer)
            ->post("/billing/payments/{$payment->id}/refunds", ['amount' => 500000, 'reason' => 'Coba-coba'])
            ->assertForbidden();

        // Customer pemilik mengajukan refund
        $this->actingAs($customer)
            ->post("/billing/payments/{$payment->id}/refunds", ['amount' => 500000, 'reason' => 'Reschedule dibatalkan'])
            ->assertRedirect();

        $refund = Refund::where('payment_id', $payment->id)->firstOrFail();
        $this->assertSame(RefundStatus::Requested, $refund->status);
        $this->assertSame(PaymentStatus::Paid, $payment->fresh()->status);

        // Customer tidak boleh approve refund sendiri; Finance cabang lain juga ditolak
        $this->actingAs($customer)->post("/billing/refunds/{$refund->id}/approve")->assertForbidden();
        $this->actingAs($financeGwa)->post("/billing/refunds/{$refund->id}/approve")->assertForbidden();

        // Finance cabang Makassar menyetujui dan memproses refund
        $this->actingAs($financeMks)
            ->post("/billing/refunds/{$refund->id}/approve", ['provider_refund_reference' => 'DOKU-REF-999'])
            ->assertRedirect();

        $refund->refresh();
        $this->assertSame(RefundStatus::Processed, $refund->status);
        $this->assertSame($financeMks->id, $refund->approved_by);
        $this->assertSame('DOKU-REF-999', $refund->provider_refund_reference);

        // Payment asal tetap tersimpan dengan status REFUNDED, dan invoice ikut REFUNDED
        $this->assertSame(PaymentStatus::Refunded, $payment->fresh()->status);
        $this->assertSame(InvoiceStatus::Refunded, $invoice->fresh()->status);
        $this->assertDatabaseHas('audit_logs', ['action' => 'billing.refund.process', 'record_id' => $refund->id]);
    }
}
