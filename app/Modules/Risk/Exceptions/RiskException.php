<?php

namespace App\Modules\Risk\Exceptions;

use DomainException;

class RiskException extends DomainException
{
    public static function noApprovedRuleSet(): self
    {
        return new self('Belum ada aturan risiko yang disahkan dan aktif.');
    }

    public static function invalidRuleSet(string $why): self
    {
        return new self("Aturan risiko tidak valid: $why");
    }

    public static function notAuthorized(): self
    {
        return new self('Pengguna tidak berwenang untuk tindakan risiko ini.');
    }

    public static function notPendingReview(): self
    {
        return new self('Assessment tidak sedang menunggu manual review.');
    }

    public static function reasonRequired(): self
    {
        return new self('Alasan review wajib diisi.');
    }
}
