<?php

namespace App\Modules\Fleet\Enums;

/**
 * Status operasional kendaraan (PR-002). Satu kendaraan hanya punya satu status aktif.
 * Domain ini TERPISAH dari ReservationStatus milik modul Reservation.
 */
enum VehicleStatus: string
{
    case Available = 'available';
    case Booked = 'booked';
    case Rented = 'rented';
    case Maintenance = 'maintenance';
    case Lost = 'lost';

    public function label(): string
    {
        return match ($this) {
            self::Available => 'Tersedia',
            self::Booked => 'Dipesan',
            self::Rented => 'Disewa',
            self::Maintenance => 'Maintenance',
            self::Lost => 'Hilang',
        };
    }

    /**
     * Transisi status yang diizinkan.
     * OPEN: aturan final perlu disepakati dengan Anmul (reservation) & Shalom (maintenance).
     *
     * @return list<self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Available => [self::Booked, self::Maintenance, self::Lost],
            self::Booked => [self::Available, self::Rented, self::Maintenance],
            self::Rented => [self::Available, self::Maintenance, self::Lost],
            self::Maintenance => [self::Available, self::Lost],
            self::Lost => [self::Maintenance],
        };
    }

    public function canTransitionTo(self $target): bool
    {
        return in_array($target, $this->allowedTransitions(), true);
    }

    /** Status yang tidak boleh disewakan sama sekali. */
    public function blocksRental(): bool
    {
        return in_array($this, [self::Maintenance, self::Lost], true);
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
