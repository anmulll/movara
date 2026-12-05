<?php

namespace App\Modules\Fleet\Enums;

/**
 * Kondisi fisik kendaraan, diperbarui saat inspeksi pickup/return.
 * OPEN: kategori kondisi final perlu disepakati tim.
 */
enum VehicleCondition: string
{
    case Good = 'good';
    case MinorDamage = 'minor_damage';
    case MajorDamage = 'major_damage';

    public function label(): string
    {
        return match ($this) {
            self::Good => 'Baik',
            self::MinorDamage => 'Rusak Ringan',
            self::MajorDamage => 'Rusak Berat',
        };
    }

    /** Kendaraan rusak berat tidak layak disewakan (BR kelayakan kendaraan). */
    public function isRoadworthy(): bool
    {
        return $this !== self::MajorDamage;
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
