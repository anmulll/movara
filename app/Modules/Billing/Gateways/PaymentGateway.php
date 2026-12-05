<?php

namespace App\Modules\Billing\Gateways;

use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;

interface PaymentGateway
{
    public function providerCode(): string;

    /**
     * Membuat checkout request ke payment gateway dan mengembalikan payment URL + reference.
     */
    public function createCheckout(
        Invoice $invoice,
        Payment $payment,
        string $customerName,
        string $customerEmail,
        string $returnUrl,
        ?string $notificationUrl = null,
    ): CheckoutRequestResult;

    /**
     * Memeriksa status transaksi langsung ke server payment gateway (rekonsiliasi).
     */
    public function queryOrderStatus(Payment $payment): OrderStatusResult;
}
