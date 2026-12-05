<?php

namespace App\Modules\Reservation\Support;

use App\Shared\Support\Contracts\CustomerEligibility;

/** PLACEHOLDER sampai modul Customer terintegrasi (decision log D-12). Tidak untuk production. */
class UnintegratedCustomerEligibility implements CustomerEligibility
{
    public function isEligible(int $customerId): bool
    {
        return true;
    }
}
