<?php

namespace App\Modules\Rental\Enums;

/**
 * Jenis biaya tambahan/denda saat return.
 * OPEN: tarif & rumus final belum ditetapkan PM; sementara nominal diinput petugas.
 */
enum ChargeType: string
{
    case LateReturn = 'late_return';
    case Damage = 'damage';
    case Fuel = 'fuel';
    case Cleaning = 'cleaning';
    case ExtraKm = 'extra_km';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::LateReturn => 'Denda Keterlambatan',
            self::Damage => 'Biaya Kerusakan',
            self::Fuel => 'Biaya Bahan Bakar',
            self::Cleaning => 'Biaya Kebersihan',
            self::ExtraKm => 'Kelebihan Kilometer',
            self::Other => 'Lainnya',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
