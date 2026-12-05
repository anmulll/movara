<?php

namespace App\Modules\Billing\Gateways;

use Carbon\CarbonInterface;

final readonly class CheckoutRequestResult
{
    public function __construct(
        public string $providerCode,
        public string $merchantOrderId,
        public ?string $providerReference,
        public string $paymentUrl,
        public ?CarbonInterface $expiresAt = null,
        public array $metadata = [],
    ) {}
}
