<?php

namespace App\Modules\Rental\Enums;

/**
 * Lifecycle transaksi rental (PR-004). Terpisah dari ReservationStatus (Anmul)
 * dan VehicleStatus (Fleet).
 *
 * Alur: Active (pickup selesai) -> Returned (kendaraan kembali, inspeksi berjalan) -> Completed.
 */
enum RentalStatus: string
{
    case Active = 'active';
    case Returned = 'returned';
    case Completed = 'completed';

    public function label(): string
    {
        return match ($this) {
            self::Active => 'Sedang Disewa',
            self::Returned => 'Dikembalikan - Menunggu Inspeksi',
            self::Completed => 'Selesai',
        };
    }

    /** Rental yang masih "memegang" kendaraan: satu kendaraan hanya boleh punya satu. */
    public function isOpen(): bool
    {
        return $this !== self::Completed;
    }

    /** @return list<string> */
    public static function openValues(): array
    {
        return [self::Active->value, self::Returned->value];
    }
}
