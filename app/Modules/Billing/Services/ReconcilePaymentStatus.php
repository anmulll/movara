<?php

namespace App\Modules\Billing\Services;

use App\Modules\Billing\Exceptions\BillingException;
use App\Modules\Billing\Gateways\PaymentGateway;
use App\Modules\Billing\Models\Payment;
use Illuminate\Support\Facades\DB;

class ReconcilePaymentStatus
{
    public function __construct(
        private PaymentGateway $gateway,
        private ProcessDokuNotification $processor,
    ) {}

    public function handle(int $paymentId, ?int $actorId = null): Payment
    {
        $payment = Payment::query()->findOrFail($paymentId);
        $result = $this->gateway->queryOrderStatus($payment);

        $targetStatus = $this->processor->mapDokuStatus($result->status);
        if ($targetStatus === null) {
            throw BillingException::gatewayFailed("Status rekonsiliasi tidak dikenali: {$result->status}");
        }

        if ($result->amount !== null && bccomp((string) $payment->amount, $result->amount, 2) !== 0) {
            throw BillingException::gatewayFailed('Nominal hasil rekonsiliasi DOKU tidak cocok dengan invoice internal.');
        }

        if ($result->currency !== null && $result->currency !== strtoupper((string) $payment->currency)) {
            throw BillingException::gatewayFailed('Mata uang hasil rekonsiliasi DOKU tidak cocok.');
        }

        DB::transaction(function () use ($payment, $targetStatus, $result, $actorId) {
            $locked = Payment::query()->lockForUpdate()->findOrFail($payment->id);
            $this->processor->applyPaymentTransition(
                payment: $locked,
                targetStatus: $targetStatus,
                providerReference: $result->providerReference,
                source: 'reconciliation',
                actorId: $actorId,
            );
        });

        return $payment->fresh();
    }
}
