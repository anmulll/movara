<?php

namespace App\Modules\Rental\Enums;

use App\Modules\Fleet\Enums\VehicleCondition;

enum DamageSeverity: string
{
    case Minor = 'minor';
    case Major = 'major';

    public function label(): string
    {
        return match ($this) {
            self::Minor => 'Ringan',
            self::Major => 'Berat',
        };
    }

    /** Kondisi kendaraan yang dihasilkan kerusakan ini (dipakai saat return). */
    public function vehicleCondition(): VehicleCondition
    {
        return match ($this) {
            self::Minor => VehicleCondition::MinorDamage,
            self::Major => VehicleCondition::MajorDamage,
        };
    }
}
