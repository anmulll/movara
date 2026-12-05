<?php

namespace App\Modules\Billing\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Exceptions\BillingException;
use App\Modules\Billing\Gateways\PaymentGateway;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

class CreatePaymentRequest
{
    public function __construct(
        private PaymentGateway $gateway,
        private AuditLogger $audit,
    ) {}

    public function handle(
        int $invoiceId,
        string $customerName,
        string $customerEmail,
        string $returnUrl,
        ?string $notificationUrl = null,
        ?int $actorId = null,
    ): Payment {
        // Langkah 1: Lock invoice, expired-kan attempt PENDING lama, dan buat attempt PENDING baru.
        [$invoice, $payment] = DB::transaction(function () use ($invoiceId, $actorId) {
            $invoice = Invoice::query()->lockForUpdate()->findOrFail($invoiceId);

            if (! $invoice->status->isPayable()) {
                throw BillingException::invoiceNotPayable();
            }

            if (bccomp((string) $invoice->total_amount, '0.00', 2) <= 0) {
                throw BillingException::invalidAmount();
            }

            Payment::query()
                ->where('invoice_id', $invoice->id)
                ->where('status', PaymentStatus::Pending->value)
                ->update([
                    'status' => PaymentStatus::Expired->value,
                    'failure_reason' => 'Digantikan oleh payment attempt baru.',
                    'updated_at' => now(),
                ]);

            $payment = $this->persistAttempt($invoice, $actorId);

            return [$invoice, $payment];
        });

        // Langkah 2: Panggil DOKU Checkout di luar DB transaction agar tidak menahan row lock selama HTTP I/O.
        try {
            $result = $this->gateway->createCheckout(
                invoice: $invoice,
                payment: $payment,
                customerName: $customerName,
                customerEmail: $customerEmail,
                returnUrl: $returnUrl,
                notificationUrl: $notificationUrl,
            );
        } catch (Throwable $e) {
            $payment->update([
                'status' => PaymentStatus::Failed,
                'failure_reason' => Str::limit($e->getMessage(), 250),
            ]);

            $this->audit->record(
                action: 'billing.payment.failed_request',
                module: 'billing',
                subject: $payment,
                new: ['merchant_order_id' => $payment->merchant_order_id, 'status' => PaymentStatus::Failed->value],
                userId: $actorId,
                branchId: $invoice->branch_id,
            );

            throw $e;
        }

        $payment->update([
            'provider_reference' => $result->providerReference,
            'payment_url' => $result->paymentUrl,
            'expires_at' => $result->expiresAt,
            'metadata_json' => $result->metadata,
        ]);

        $this->audit->record(
            action: 'billing.payment.create',
            module: 'billing',
            subject: $payment,
            new: $payment->only(['invoice_id', 'merchant_order_id', 'provider_reference', 'amount', 'currency', 'status']),
            userId: $actorId,
            branchId: $invoice->branch_id,
        );

        return $payment->fresh();
    }

    private function persistAttempt(Invoice $invoice, ?int $actorId): Payment
    {
        for ($i = 0; $i < 5; $i++) {
            try {
                return Payment::create([
                    'invoice_id' => $invoice->id,
                    'provider_code' => $this->gateway->providerCode(),
                    'merchant_order_id' => 'MVR-PAY-'.now()->format('ymdHis').'-'.Str::upper(Str::random(6)),
                    'amount' => $invoice->total_amount,
                    'currency' => $invoice->currency,
                    'status' => PaymentStatus::Pending,
                    'created_by' => $actorId,
                ]);
            } catch (UniqueConstraintViolationException) {
                // merchant_order_id bentrok: coba lagi.
            }
        }

        throw new \RuntimeException('Gagal membuat merchant order ID unik.');
    }
}
