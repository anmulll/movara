<?php

namespace App\Modules\Rental\Enums;

enum InspectionType: string
{
    case Pickup = 'pickup';
    case Return = 'return';

    public function label(): string
    {
        return match ($this) {
            self::Pickup => 'Inspeksi Pickup',
            self::Return => 'Inspeksi Pengembalian',
        };
    }
}
