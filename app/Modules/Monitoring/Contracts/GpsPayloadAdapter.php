<?php

namespace App\Modules\Monitoring\Contracts;

use App\Modules\Monitoring\DTOs\NormalizedGpsPayload;

interface GpsPayloadAdapter
{
    public function providerCode(): string;

    public function parse(array $rawPayload, bool $isSimulated = false): NormalizedGpsPayload;
}
