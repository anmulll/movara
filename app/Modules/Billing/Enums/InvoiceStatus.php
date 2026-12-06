<?php

namespace App\Modules\Billing\Enums;

enum InvoiceStatus: string
{
    case Unpaid = 'UNPAID';
    case Paid = 'PAID';
    case Cancelled = 'CANCELLED';
    case Expired = 'EXPIRED';
    case Refunded = 'REFUNDED';

    public function isPayable(): bool
    {
        return $this === self::Unpaid;
    }
}
