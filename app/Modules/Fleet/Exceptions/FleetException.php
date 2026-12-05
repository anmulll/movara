<?php

namespace App\Modules\Fleet\Exceptions;

use App\Modules\Fleet\Enums\VehicleStatus;
use DomainException;

class FleetException extends DomainException
{
    public static function invalidTransition(VehicleStatus $from, VehicleStatus $to): self
    {
        return new self("Status kendaraan tidak dapat diubah dari {$from->label()} ke {$to->label()}.");
    }

    public static function sameStatus(VehicleStatus $status): self
    {
        return new self("Kendaraan sudah berstatus {$status->label()}.");
    }

    public static function notRoadworthy(): self
    {
        return new self('Kendaraan dalam kondisi tidak layak sehingga tidak dapat dijadikan tersedia atau disewakan.');
    }
}
