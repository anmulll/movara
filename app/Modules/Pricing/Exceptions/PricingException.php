<?php

namespace App\Modules\Pricing\Exceptions;

use DomainException;

class PricingException extends DomainException
{
    public static function noApprovedRuleSet(): self
    {
        return new self('Belum ada aturan harga yang disahkan dan aktif. Harga tidak dapat dihitung.');
    }

    public static function invalidConfig(string $why): self
    {
        return new self("Konfigurasi aturan harga tidak valid: $why");
    }

    public static function unsupportedFormula(string $key): self
    {
        return new self("Formula harga '$key' tidak didukung.");
    }

    public static function notAuthorized(): self
    {
        return new self('Pengguna tidak berwenang mengesahkan aturan harga.');
    }

    public static function alreadySnapshotted(): self
    {
        return new self('Snapshot harga untuk reservasi ini sudah ada dan tidak dapat diubah.');
    }
}
