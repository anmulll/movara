<?php

namespace App\Modules\Billing\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Gateways\DokuCheckoutGateway;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;
use App\Modules\Billing\Models\PaymentNotification;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Services\ReservationHistory;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class ProcessDokuNotification
{
    private const SENSITIVE_KEYS = [
        'secret', 'secret_key', 'api_key', 'client_secret', 'signature',
        'authorization', 'token', 'card_number', 'cvv', 'password',
    ];

    public function __construct(
        private DokuCheckoutGateway $gateway,
        private ReservationHistory $reservationHistory,
        private AuditLogger $audit,
    ) {}

    /**
     * Memproses HTTP Notification dari DOKU Checkout secara terverifikasi dan idempotent.
     *
     * @return array{http_status: int, status: string, message: string, idempotent?: bool}
     */
    public function handle(
        string $rawBody,
        array $headers,
        string $requestTarget = '/webhooks/doku/notification',
    ): array {
        $payload = json_decode($rawBody, true);
        $payloadArray = is_array($payload) ? $payload : [];
        $sanitizedPayload = $this->sanitize($payloadArray);
        $payloadHash = hash('sha256', $rawBody);

        $clientIdHeader = $this->header($headers, 'client-id');
        $requestIdHeader = $this->header($headers, 'request-id');
        $timestampHeader = $this->header($headers, 'request-timestamp');
        $signatureHeader = $this->header($headers, 'signature');

        $expectedClientId = trim((string) config('doku.client_id'));
        $secretKey = trim((string) config('doku.secret_key'));

        $signatureValid = $expectedClientId !== ''
            && $secretKey !== ''
            && $clientIdHeader !== ''
            && $requestIdHeader !== ''
            && $timestampHeader !== ''
            && $signatureHeader !== ''
            && hash_equals($expectedClientId, $clientIdHeader)
            && $this->gateway->verifySignature(
                providedSignature: $signatureHeader,
                clientId: $clientIdHeader,
                requestId: $requestIdHeader,
                requestTimestamp: $timestampHeader,
                requestTarget: $requestTarget,
                secretKey: $secretKey,
                rawBody: $rawBody,
            );

        if (! $signatureValid) {
            $eventKey = 'rejected:'.($requestIdHeader !== '' ? $requestIdHeader : 'no-id').':'.substr($payloadHash, 0, 16);
            $this->recordRejectedNotification($eventKey, $payloadHash, $sanitizedPayload, 'Signature atau Client-Id DOKU tidak valid.', false);

            $this->audit->record(
                action: 'billing.webhook.invalid_signature',
                module: 'billing',
                new: ['provider_code' => 'doku_checkout', 'request_id' => $requestIdHeader ?: null, 'payload_hash' => $payloadHash],
            );

            return [
                'http_status' => 401,
                'status' => 'REJECTED',
                'message' => 'Signature tidak valid.',
            ];
        }

        if (! is_array($payload)) {
            $eventKey = 'invalid-json:'.($requestIdHeader ?: $payloadHash);
            $this->recordRejectedNotification($eventKey, $payloadHash, [], 'Payload JSON tidak valid.', true);

            return [
                'http_status' => 422,
                'status' => 'REJECTED',
                'message' => 'Payload JSON tidak valid.',
            ];
        }

        $merchantOrderId = trim((string) (data_get($payloadArray, 'order.invoice_number') ?? ''));
        $rawTxStatus = strtoupper(trim((string) (data_get($payloadArray, 'transaction.status') ?? '')));
        $incomingAmountRaw = data_get($payloadArray, 'order.amount');
        $incomingCurrency = strtoupper(trim((string) (data_get($payloadArray, 'order.currency') ?? 'IDR')));
        $providerRef = data_get($payloadArray, 'transaction.original_request_id')
            ?? data_get($payloadArray, 'transaction.id')
            ?? data_get($payloadArray, 'payment.token_id');

        $eventKey = $requestIdHeader !== ''
            ? $requestIdHeader
            : "{$merchantOrderId}:{$rawTxStatus}:{$payloadHash}";

        return DB::transaction(function () use (
            $eventKey,
            $payloadHash,
            $sanitizedPayload,
            $merchantOrderId,
            $rawTxStatus,
            $incomingAmountRaw,
            $incomingCurrency,
            $providerRef
        ) {
            // Cek idempotensi berdasarkan event key yang sudah tercatat.
            $existingEvent = PaymentNotification::query()
                ->where('provider_code', 'doku_checkout')
                ->where('provider_event_key', $eventKey)
                ->lockForUpdate()
                ->first();

            if ($existingEvent !== null && in_array($existingEvent->processing_status, ['PROCESSED', 'IGNORED_OUT_OF_ORDER'], true)) {
                return [
                    'http_status' => 200,
                    'status' => 'DUPLICATE_IGNORED',
                    'message' => 'Notification sudah pernah diproses sebelumnya.',
                    'idempotent' => true,
                ];
            }

            $notification = $existingEvent ?? $this->createNotificationRow($eventKey, $payloadHash, $sanitizedPayload);

            $payment = $merchantOrderId !== ''
                ? Payment::query()->where('merchant_order_id', $merchantOrderId)->lockForUpdate()->first()
                : null;

            if ($payment === null) {
                $notification->update([
                    'processing_status' => 'REJECTED',
                    'error_message' => 'Referensi merchant_order_id tidak ditemukan.',
                    'processed_at' => now(),
                ]);

                return [
                    'http_status' => 422,
                    'status' => 'REJECTED',
                    'message' => 'Referensi transaksi tidak ditemukan.',
                ];
            }

            $notification->payment_id = $payment->id;

            // Validasi nominal dan currency.
            if ($incomingAmountRaw === null || ! is_numeric($incomingAmountRaw)) {
                $notification->update([
                    'payment_id' => $payment->id,
                    'processing_status' => 'REJECTED',
                    'error_message' => 'Nominal pada payload notification tidak valid.',
                    'processed_at' => now(),
                ]);

                return [
                    'http_status' => 422,
                    'status' => 'REJECTED',
                    'message' => 'Nominal tidak valid.',
                ];
            }

            $incomingAmount = number_format((float) $incomingAmountRaw, 2, '.', '');
            if (bccomp((string) $payment->amount, $incomingAmount, 2) !== 0) {
                $notification->update([
                    'payment_id' => $payment->id,
                    'processing_status' => 'REJECTED',
                    'error_message' => "Nominal tidak cocok (internal: {$payment->amount}, payload: {$incomingAmount}).",
                    'processed_at' => now(),
                ]);

                return [
                    'http_status' => 422,
                    'status' => 'REJECTED',
                    'message' => 'Nominal transaksi tidak sesuai.',
                ];
            }

            if ($incomingCurrency !== strtoupper((string) $payment->currency)) {
                $notification->update([
                    'payment_id' => $payment->id,
                    'processing_status' => 'REJECTED',
                    'error_message' => "Currency tidak cocok (internal: {$payment->currency}, payload: {$incomingCurrency}).",
                    'processed_at' => now(),
                ]);

                return [
                    'http_status' => 422,
                    'status' => 'REJECTED',
                    'message' => 'Mata uang transaksi tidak sesuai.',
                ];
            }

            $targetStatus = $this->mapDokuStatus($rawTxStatus);
            if ($targetStatus === null) {
                $notification->update([
                    'payment_id' => $payment->id,
                    'processing_status' => 'REJECTED',
                    'error_message' => "Status transaksi tidak dikenali: {$rawTxStatus}",
                    'processed_at' => now(),
                ]);

                return [
                    'http_status' => 422,
                    'status' => 'REJECTED',
                    'message' => 'Status transaksi tidak dikenali.',
                ];
            }

            $outcome = $this->applyPaymentTransition(
                payment: $payment,
                targetStatus: $targetStatus,
                providerReference: $providerRef ? (string) $providerRef : null,
                source: 'webhook',
            );

            $notification->update([
                'payment_id' => $payment->id,
                'processing_status' => $outcome,
                'processed_at' => now(),
            ]);

            return [
                'http_status' => 200,
                'status' => $outcome,
                'message' => $outcome === 'IGNORED_OUT_OF_ORDER'
                    ? 'Callback diabaikan karena pembayaran sudah berstatus final.'
                    : 'Notification berhasil diproses.',
                'idempotent' => $outcome !== 'PROCESSED',
            ];
        });
    }

    /**
     * Menerapkan transisi status payment, invoice, dan konfirmasi reservasi secara atomik.
     * Dipakai bersama oleh webhook DOKU dan rekonsiliasi server-side.
     */
    public function applyPaymentTransition(
        Payment $payment,
        PaymentStatus $targetStatus,
        ?string $providerReference = null,
        string $source = 'webhook',
        ?int $actorId = null,
    ): string {
        if ($payment->status->isFinal()) {
            // Jangan pernah menurunkan status final (PAID / REFUNDED) akibat callback terlambat/out-of-order.
            return 'IGNORED_OUT_OF_ORDER';
        }

        if ($payment->status === $targetStatus) {
            return 'PROCESSED';
        }

        $invoice = Invoice::query()->lockForUpdate()->findOrFail($payment->invoice_id);
        $oldPaymentStatus = $payment->status->value;

        if ($targetStatus === PaymentStatus::Paid) {
            $payment->update([
                'status' => PaymentStatus::Paid,
                'verified_at' => now(),
                'provider_reference' => $providerReference ?? $payment->provider_reference,
                'failure_reason' => null,
            ]);

            if ($invoice->status === InvoiceStatus::Unpaid) {
                $invoice->update([
                    'status' => InvoiceStatus::Paid,
                    'paid_at' => now(),
                ]);
            }

            if ($invoice->reservation_id !== null) {
                $reservation = Reservation::query()->lockForUpdate()->find($invoice->reservation_id);
                if ($reservation !== null && in_array($reservation->status, [ReservationStatus::PendingPayment, ReservationStatus::Booked], true)) {
                    $oldResStatus = $reservation->status;
                    $reservation->update(['status' => ReservationStatus::Confirmed]);
                    $this->reservationHistory->record(
                        $reservation,
                        $oldResStatus,
                        ReservationStatus::Confirmed,
                        "Pembayaran terverifikasi via {$source} ({$payment->merchant_order_id})",
                        $actorId,
                    );
                    $this->audit->record(
                        action: 'reservation.confirm',
                        module: 'reservation',
                        subject: $reservation,
                        old: ['status' => $oldResStatus->value],
                        new: ['status' => ReservationStatus::Confirmed->value, 'payment_id' => $payment->id],
                        userId: $actorId,
                        branchId: $reservation->branch_id,
                    );
                }
            }

            $this->audit->record(
                action: 'billing.payment.verified',
                module: 'billing',
                subject: $payment,
                old: ['status' => $oldPaymentStatus],
                new: ['status' => PaymentStatus::Paid->value, 'source' => $source, 'provider_reference' => $payment->provider_reference],
                userId: $actorId,
                branchId: $invoice->branch_id,
            );

            return 'PROCESSED';
        }

        // FAILED atau EXPIRED hanya boleh mengubah status jika masih PENDING.
        if ($payment->status === PaymentStatus::Pending && in_array($targetStatus, [PaymentStatus::Failed, PaymentStatus::Expired], true)) {
            $payment->update([
                'status' => $targetStatus,
                'provider_reference' => $providerReference ?? $payment->provider_reference,
                'failure_reason' => "Status dari {$source}: {$targetStatus->value}",
            ]);

            $this->audit->record(
                action: 'billing.payment.status_updated',
                module: 'billing',
                subject: $payment,
                old: ['status' => $oldPaymentStatus],
                new: ['status' => $targetStatus->value, 'source' => $source],
                userId: $actorId,
                branchId: $invoice->branch_id,
            );
        }

        return 'PROCESSED';
    }

    public function mapDokuStatus(string $rawStatus): ?PaymentStatus
    {
        return match (strtoupper(trim($rawStatus))) {
            'SUCCESS', 'PAID', 'SETTLED' => PaymentStatus::Paid,
            'FAILED', 'FAIL', 'DENIED' => PaymentStatus::Failed,
            'EXPIRED' => PaymentStatus::Expired,
            'PENDING' => PaymentStatus::Pending,
            default => null,
        };
    }

    public function sanitize(array $values): array
    {
        foreach ($values as $key => $value) {
            if (in_array(strtolower((string) $key), self::SENSITIVE_KEYS, true)) {
                $values[$key] = '[REDACTED]';
            } elseif (is_array($value)) {
                $values[$key] = $this->sanitize($value);
            }
        }

        return $values;
    }

    private function header(array $headers, string $name): string
    {
        foreach ($headers as $k => $v) {
            if (strtolower((string) $k) === $name) {
                $val = is_array($v) ? ($v[0] ?? '') : $v;

                return trim((string) $val);
            }
        }

        return '';
    }

    private function createNotificationRow(string $eventKey, string $payloadHash, array $sanitizedPayload): PaymentNotification
    {
        return PaymentNotification::create([
            'provider_code' => 'doku_checkout',
            'provider_event_key' => $eventKey,
            'payload_hash' => $payloadHash,
            'signature_valid' => true,
            'processing_status' => 'RECEIVED',
            'sanitized_payload_json' => $sanitizedPayload,
            'received_at' => now(),
        ]);
    }

    private function recordRejectedNotification(
        string $eventKey,
        string $payloadHash,
        array $sanitizedPayload,
        string $errorMessage,
        bool $signatureValid,
    ): void {
        try {
            PaymentNotification::create([
                'provider_code' => 'doku_checkout',
                'provider_event_key' => $eventKey,
                'payload_hash' => $payloadHash,
                'signature_valid' => $signatureValid,
                'processing_status' => 'REJECTED',
                'sanitized_payload_json' => $sanitizedPayload,
                'error_message' => $errorMessage,
                'received_at' => now(),
                'processed_at' => now(),
            ]);
        } catch (UniqueConstraintViolationException) {
            // Sudah pernah tercatat dengan event key yang sama.
        }
    }
}
