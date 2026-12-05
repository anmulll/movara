<?php

namespace App\Modules\Identity\Services;

use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Shared\Support\Contracts\CustomerEligibility;

/**
 * Implementasi nyata kontrak CustomerEligibility (BR-003, BR-005).
 */
class CustomerEligibilityService implements CustomerEligibility
{
    public function isEligible(int $customerId): bool
    {
        $customer = Customer::query()->find($customerId);

        if (! $customer) {
            return false;
        }

        return $customer->account_status === AccountStatus::Active
            && $customer->verification_status === VerificationStatus::Verified;
    }
}
