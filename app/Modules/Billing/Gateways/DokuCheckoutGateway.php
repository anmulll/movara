<?php

namespace App\Modules\Billing\Gateways;

use App\Modules\Billing\Exceptions\BillingException;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

class DokuCheckoutGateway implements PaymentGateway
{
    public function providerCode(): string
    {
        return 'doku_checkout';
    }

    public function createCheckout(
        Invoice $invoice,
        Payment $payment,
        string $customerName,
        string $customerEmail,
        string $returnUrl,
        ?string $notificationUrl = null,
    ): CheckoutRequestResult {
        $clientId = trim((string) config('doku.client_id'));
        $secretKey = trim((string) config('doku.secret_key'));
        $baseUrl = rtrim((string) config('doku.base_url'), '/');
        $checkoutPath = '/'.ltrim((string) config('doku.checkout_path', '/checkout/v1/payment'), '/');

        if ($clientId === '' || $secretKey === '' || $baseUrl === '') {
            throw BillingException::gatewayNotConfigured();
        }

        $dueMinutes = max(5, (int) config('doku.payment_due_minutes', 60));
        $payload = [
            'order' => [
                'amount' => (int) round((float) $payment->amount),
                'invoice_number' => $payment->merchant_order_id,
                'currency' => $payment->currency,
                'callback_url' => $returnUrl,
                'auto_redirect' => true,
            ],
            'payment' => [
                'payment_due_date' => $dueMinutes,
            ],
            'customer' => [
                'id' => 'CUST-'.$invoice->customer_id,
                'name' => Str::limit($customerName, 100, ''),
                'email' => $customerEmail,
            ],
        ];

        if ($notificationUrl !== null && trim($notificationUrl) !== '') {
            $payload['additional_info'] = [
                'override_notification_url' => $notificationUrl,
            ];
        }

        $jsonBody = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        $requestId = (string) Str::uuid();
        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $signature = $this->generateSignature(
            clientId: $clientId,
            requestId: $requestId,
            requestTimestamp: $timestamp,
            requestTarget: $checkoutPath,
            secretKey: $secretKey,
            rawBody: $jsonBody,
        );

        try {
            $response = Http::timeout(15)
                ->withHeaders([
                    'Client-Id' => $clientId,
                    'Request-Id' => $requestId,
                    'Request-Timestamp' => $timestamp,
                    'Signature' => $signature,
                    'Content-Type' => 'application/json',
                    'Accept' => 'application/json',
                ])
                ->withBody($jsonBody, 'application/json')
                ->post($baseUrl.$checkoutPath);
        } catch (Throwable $e) {
            throw BillingException::gatewayFailed('Koneksi ke gateway gagal ('.$e->getMessage().').');
        }

        $data = $response->json();
        if (! $response->successful() || ! is_array($data)) {
            $errorMsg = is_array($data)
                ? (string) (data_get($data, 'error.message') ?? data_get($data, 'message.0') ?? 'HTTP '.$response->status())
                : 'HTTP '.$response->status();
            throw BillingException::gatewayFailed($errorMsg);
        }

        $paymentUrl = (string) (data_get($data, 'response.payment.url') ?? '');
        if ($paymentUrl === '') {
            throw BillingException::gatewayFailed('DOKU tidak mengembalikan payment URL.');
        }

        $providerReference = data_get($data, 'response.payment.token_id')
            ?? data_get($data, 'response.order.session_id')
            ?? data_get($data, 'response.order.invoice_number');

        $expiredRaw = data_get($data, 'response.payment.expired_datetime')
            ?? data_get($data, 'response.payment.expired_date');
        $expiresAt = $expiredRaw ? CarbonImmutable::parse((string) $expiredRaw) : now()->toImmutable()->addMinutes($dueMinutes);

        return new CheckoutRequestResult(
            providerCode: $this->providerCode(),
            merchantOrderId: $payment->merchant_order_id,
            providerReference: $providerReference ? (string) $providerReference : null,
            paymentUrl: $paymentUrl,
            expiresAt: $expiresAt,
            metadata: [
                'request_id' => $requestId,
                'doku_session_id' => data_get($data, 'response.order.session_id'),
                'doku_token_id' => data_get($data, 'response.payment.token_id'),
            ],
        );
    }

    public function queryOrderStatus(Payment $payment): OrderStatusResult
    {
        $clientId = trim((string) config('doku.client_id'));
        $secretKey = trim((string) config('doku.secret_key'));
        $baseUrl = rtrim((string) config('doku.base_url'), '/');
        $prefix = '/'.ltrim((string) config('doku.status_path_prefix', '/orders/v1/status/'), '/');
        $target = rtrim($prefix, '/').'/'.$payment->merchant_order_id;

        if ($clientId === '' || $secretKey === '' || $baseUrl === '') {
            throw BillingException::gatewayNotConfigured();
        }

        $requestId = (string) Str::uuid();
        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $signature = $this->generateSignature(
            clientId: $clientId,
            requestId: $requestId,
            requestTimestamp: $timestamp,
            requestTarget: $target,
            secretKey: $secretKey,
            rawBody: null,
        );

        try {
            $response = Http::timeout(15)
                ->withHeaders([
                    'Client-Id' => $clientId,
                    'Request-Id' => $requestId,
                    'Request-Timestamp' => $timestamp,
                    'Signature' => $signature,
                    'Accept' => 'application/json',
                ])
                ->get($baseUrl.$target);
        } catch (Throwable $e) {
            throw BillingException::gatewayFailed('Gagal memeriksa status ke DOKU ('.$e->getMessage().').');
        }

        $data = $response->json();
        if (! $response->successful() || ! is_array($data)) {
            $errorMsg = is_array($data)
                ? (string) (data_get($data, 'error.message') ?? data_get($data, 'message.0') ?? 'HTTP '.$response->status())
                : 'HTTP '.$response->status();
            throw BillingException::gatewayFailed($errorMsg);
        }

        $rawStatus = strtoupper((string) (data_get($data, 'transaction.status') ?? data_get($data, 'order.status') ?? 'PENDING'));
        $amount = data_get($data, 'order.amount');
        $currency = data_get($data, 'order.currency');
        $providerRef = data_get($data, 'transaction.original_request_id')
            ?? data_get($data, 'payment.token_id')
            ?? data_get($data, 'order.session_id');

        return new OrderStatusResult(
            merchantOrderId: (string) (data_get($data, 'order.invoice_number') ?? $payment->merchant_order_id),
            status: $rawStatus,
            amount: $amount !== null ? number_format((float) $amount, 2, '.', '') : null,
            currency: $currency ? strtoupper((string) $currency) : null,
            providerReference: $providerRef ? (string) $providerRef : null,
            sanitizedPayload: $data,
        );
    }

    public function generateSignature(
        string $clientId,
        string $requestId,
        string $requestTimestamp,
        string $requestTarget,
        string $secretKey,
        ?string $rawBody = null,
    ): string {
        $lines = [
            "Client-Id:{$clientId}",
            "Request-Id:{$requestId}",
            "Request-Timestamp:{$requestTimestamp}",
            "Request-Target:{$requestTarget}",
        ];

        if ($rawBody !== null) {
            $lines[] = 'Digest:'.base64_encode(hash('sha256', $rawBody, true));
        }

        $component = implode("\n", $lines);
        $hmac = base64_encode(hash_hmac('sha256', $component, $secretKey, true));

        return 'HMACSHA256='.$hmac;
    }

    public function verifySignature(
        string $providedSignature,
        string $clientId,
        string $requestId,
        string $requestTimestamp,
        string $requestTarget,
        string $secretKey,
        string $rawBody,
    ): bool {
        $expected = $this->generateSignature(
            clientId: $clientId,
            requestId: $requestId,
            requestTimestamp: $requestTimestamp,
            requestTarget: $requestTarget,
            secretKey: $secretKey,
            rawBody: $rawBody,
        );

        return hash_equals($expected, trim($providedSignature));
    }
}
