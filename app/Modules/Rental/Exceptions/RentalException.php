<?php

namespace App\Modules\Rental\Exceptions;

use DomainException;

class RentalException extends DomainException
{
    public static function reservationNotConfirmed(): self
    {
        return new self('Pickup hanya dapat dilakukan untuk reservasi yang sudah dikonfirmasi (sudah dibayar).');
    }

    public static function alreadyPickedUp(): self
    {
        return new self('Reservasi ini sudah diproses pickup sebelumnya.');
    }

    public static function reservationEnded(): self
    {
        return new self('Periode reservasi sudah berakhir sehingga tidak dapat diproses pickup.');
    }

    public static function customerNotEligible(): self
    {
        return new self('Data pelanggan belum memenuhi syarat (verifikasi) untuk memulai rental.');
    }

    /** @param  list<string>  $reasons */
    public static function vehicleNotEligible(array $reasons = []): self
    {
        $detail = $reasons === [] ? '' : ' Alasan: '.implode('; ', array_map(fn (string $r) => rtrim($r, '. '), $reasons)).'.';

        return new self('Kendaraan tidak layak untuk disewakan saat ini.'.$detail);
    }

    public static function vehicleInUse(): self
    {
        return new self('Kendaraan masih memiliki transaksi rental yang belum selesai.');
    }

    public static function notActive(): self
    {
        return new self('Pengembalian hanya dapat dicatat untuk rental yang sedang berjalan.');
    }

    public static function notReturned(): self
    {
        return new self('Rental hanya dapat diselesaikan setelah kendaraan dikembalikan dan diinspeksi.');
    }

    public static function endOdometerBelowStart(int $start): self
    {
        return new self("Kilometer akhir tidak boleh lebih kecil dari kilometer awal ({$start} km).");
    }

    public static function odometerDecreased(int $min): self
    {
        return new self("Kilometer tidak boleh lebih kecil dari kilometer tercatat ({$min} km).");
    }
}
