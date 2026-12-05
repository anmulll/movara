<?php

namespace App\Shared\Support\Contracts;

/** Kontrak dari modul Identity/Customer (owner: Caca). BR-003, BR-005. */
interface CustomerEligibility
{
    public function isEligible(int $customerId): bool;
}
