<?php

namespace App\Modules\Monitoring\DTOs;

use Carbon\CarbonImmutable;

readonly class NormalizedGpsPayload
{
    public function __construct(
        public string $providerCode,
        public string $deviceUid,
        public float $latitude,
        public float $longitude,
        public ?float $speed,
        public ?float $heading,
        public CarbonImmutable $sourceTimestamp,
        public bool $isSimulated,
        public string $payloadHash,
    ) {}
}
