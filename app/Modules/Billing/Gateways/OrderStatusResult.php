<?php

namespace App\Modules\Billing\Gateways;

final readonly class OrderStatusResult
{
    public function __construct(
        public string $merchantOrderId,
        public string $status,
        public ?string $amount = null,
        public ?string $currency = null,
        public ?string $providerReference = null,
        public array $sanitizedPayload = [],
    ) {}
}
