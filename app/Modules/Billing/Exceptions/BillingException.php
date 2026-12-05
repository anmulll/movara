<?php

namespace App\Modules\Billing\Exceptions;

use RuntimeException;

class BillingException extends RuntimeException
{
    public static function missingReservationAmount(): self
    {
        return new self('Reservasi belum memiliki nominal harga (quoted_total) yang valid untuk dibuatkan invoice.');
    }

    public static function reservationNotPayable(): self
    {
        return new self('Status reservasi tidak dapat dibuatkan invoice atau dibayar.');
    }

    public static function invoiceNotPayable(): self
    {
        return new self('Invoice ini sudah lunas atau tidak lagi dalam status dapat dibayar.');
    }

    public static function invalidAmount(): self
    {
        return new self('Nominal transaksi harus lebih besar dari nol.');
    }

    public static function gatewayNotConfigured(): self
    {
        return new self('Konfigurasi DOKU Checkout (Client ID / Secret Key) belum diatur di environment server.');
    }

    public static function gatewayFailed(string $message): self
    {
        return new self("Gagal membuat pembayaran DOKU Checkout: {$message}");
    }

    public static function paymentNotRefundable(): self
    {
        return new self('Hanya pembayaran yang sudah berstatus PAID yang dapat diajukan refund.');
    }

    public static function refundExceedsRemaining(string $remaining): self
    {
        return new self("Nominal refund melebihi sisa dana yang dapat direfund ({$remaining}).");
    }

    public static function refundNotPending(): self
    {
        return new self('Permintaan refund ini sudah diputuskan sebelumnya.');
    }
}
