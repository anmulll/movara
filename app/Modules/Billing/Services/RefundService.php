<?php

namespace App\Modules\Billing\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Enums\RefundStatus;
use App\Modules\Billing\Exceptions\BillingException;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;
use App\Modules\Billing\Models\Refund;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RefundService
{
    public function __construct(
        private AuditLogger $audit,
    ) {}

    public function request(int $paymentId, string $amount, string $reason, int $actorId): Refund
    {
        return DB::transaction(function () use ($paymentId, $amount, $reason, $actorId) {
            $payment = Payment::query()->lockForUpdate()->findOrFail($paymentId);
            $invoice = Invoice::query()->lockForUpdate()->findOrFail($payment->invoice_id);

            if ($payment->status !== PaymentStatus::Paid) {
                throw BillingException::paymentNotRefundable();
            }

            $normalizedAmount = number_format((float) $amount, 2, '.', '');
            if (bccomp($normalizedAmount, '0.00', 2) <= 0) {
                throw BillingException::invalidAmount();
            }

            $committed = (string) Refund::query()
                ->where('payment_id', $payment->id)
                ->whereIn('status', [
                    RefundStatus::Requested->value,
                    RefundStatus::Approved->value,
                    RefundStatus::Processed->value,
                ])
                ->sum('amount');

            $remaining = bcsub((string) $payment->amount, number_format((float) $committed, 2, '.', ''), 2);
            if (bccomp($normalizedAmount, $remaining, 2) > 0) {
                throw BillingException::refundExceedsRemaining($remaining);
            }

            $refund = $this->persistRefund($payment, $normalizedAmount, trim($reason), $actorId);

            $this->audit->record(
                action: 'billing.refund.request',
                module: 'billing',
                subject: $refund,
                new: $refund->only(['payment_id', 'refund_reference', 'amount', 'currency', 'status']),
                userId: $actorId,
                branchId: $invoice->branch_id,
            );

            return $refund;
        });
    }

    public function approveAndProcess(
        int $refundId,
        int $approverId,
        ?string $providerRefundReference = null,
    ): Refund {
        return DB::transaction(function () use ($refundId, $approverId, $providerRefundReference) {
            $refund = Refund::query()->lockForUpdate()->findOrFail($refundId);
            if ($refund->status !== RefundStatus::Requested) {
                throw BillingException::refundNotPending();
            }

            $payment = Payment::query()->lockForUpdate()->findOrFail($refund->payment_id);
            $invoice = Invoice::query()->lockForUpdate()->findOrFail($payment->invoice_id);

            if ($payment->status !== PaymentStatus::Paid) {
                throw BillingException::paymentNotRefundable();
            }

            $oldStatus = $refund->status->value;
            $providerRef = trim((string) ($providerRefundReference ?? ''));
            if ($providerRef === '') {
                $providerRef = 'DOKU-REF-'.now()->format('ymdHis').'-'.Str::upper(Str::random(4));
            }

            $refund->update([
                'status' => RefundStatus::Processed,
                'provider_refund_reference' => $providerRef,
                'approved_by' => $approverId,
                'approved_at' => now(),
                'processed_at' => now(),
            ]);

            // Hitung total refund yang telah diproses; payment asal tidak pernah dihapus.
            $totalProcessed = '0.00';
            foreach (Refund::query()->where('payment_id', $payment->id)->where('status', RefundStatus::Processed->value)->get() as $processed) {
                $totalProcessed = bcadd($totalProcessed, (string) $processed->amount, 2);
            }

            if (bccomp($totalProcessed, (string) $payment->amount, 2) >= 0) {
                $payment->update(['status' => PaymentStatus::Refunded]);
                $invoice->update(['status' => InvoiceStatus::Refunded]);
            }

            $this->audit->record(
                action: 'billing.refund.process',
                module: 'billing',
                subject: $refund,
                old: ['status' => $oldStatus],
                new: $refund->only(['status', 'provider_refund_reference', 'approved_by', 'amount']),
                userId: $approverId,
                branchId: $invoice->branch_id,
            );

            return $refund->fresh();
        });
    }

    public function reject(int $refundId, int $approverId, string $rejectionReason): Refund
    {
        return DB::transaction(function () use ($refundId, $approverId, $rejectionReason) {
            $refund = Refund::query()->lockForUpdate()->findOrFail($refundId);
            if ($refund->status !== RefundStatus::Requested) {
                throw BillingException::refundNotPending();
            }

            $payment = Payment::query()->findOrFail($refund->payment_id);
            $invoice = Invoice::query()->findOrFail($payment->invoice_id);
            $oldStatus = $refund->status->value;

            $refund->update([
                'status' => RefundStatus::Rejected,
                'approved_by' => $approverId,
                'approved_at' => now(),
                'rejection_reason' => trim($rejectionReason),
            ]);

            $this->audit->record(
                action: 'billing.refund.reject',
                module: 'billing',
                subject: $refund,
                old: ['status' => $oldStatus],
                new: $refund->only(['status', 'approved_by', 'rejection_reason']),
                userId: $approverId,
                branchId: $invoice->branch_id,
            );

            return $refund->fresh();
        });
    }

    private function persistRefund(Payment $payment, string $amount, string $reason, int $actorId): Refund
    {
        for ($i = 0; $i < 5; $i++) {
            try {
                return Refund::create([
                    'payment_id' => $payment->id,
                    'refund_reference' => 'REF-'.now()->format('ymdHis').'-'.Str::upper(Str::random(5)),
                    'amount' => $amount,
                    'currency' => $payment->currency,
                    'status' => RefundStatus::Requested,
                    'reason' => $reason,
                    'requested_by' => $actorId,
                ]);
            } catch (UniqueConstraintViolationException) {
                // Ulangi bila refund_reference bentrok.
            }
        }

        throw new \RuntimeException('Gagal membuat referensi refund unik.');
    }
}
