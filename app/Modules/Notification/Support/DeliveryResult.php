<?php

namespace App\Modules\Notification\Support;

use App\Modules\Notification\Enums\DeliveryStatus;

final readonly class DeliveryResult
{
    public function __construct(
        public DeliveryStatus $status,
        public ?string $providerMessageId = null,
        public ?string $error = null,
    ) {}
}
