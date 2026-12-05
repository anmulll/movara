<?php

namespace App\Modules\Reservation\Exceptions;

use DomainException;

class ReservationException extends DomainException
{
    public static function invalidPeriod(): self
    {
        return new self('Periode rental tidak valid: waktu selesai harus setelah waktu mulai dan tidak boleh di masa lalu.');
    }

    public static function vehicleUnavailable(): self
    {
        return new self('Kendaraan tidak tersedia pada periode yang diminta.');
    }

    public static function customerNotEligible(): self
    {
        return new self('Data pelanggan belum memenuhi syarat untuk melakukan booking.');
    }

    public static function notCancellable(): self
    {
        return new self('Booking tidak dapat dibatalkan pada status saat ini.');
    }

    public static function changeNotPending(): self
    {
        return new self('Perubahan jadwal sudah diproses.');
    }
}
