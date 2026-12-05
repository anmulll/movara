<?php

namespace App\Modules\Billing\Policies;

use App\Models\User;
use App\Modules\Billing\Models\Payment;

class PaymentPolicy
{
    public function view(User $user, Payment $payment): bool
    {
        $invoice = $payment->invoice;
        if ($invoice === null) {
            return false;
        }

        if ($user->can('billing.payment.view')) {
            return $user->canAccessBranch($invoice->branch_id);
        }

        if (! $user->can('billing.payment.view-own')) {
            return false;
        }

        return $payment->created_by === $user->id
            || $invoice->created_by === $user->id
            || ($user->customer !== null && (int) $invoice->customer_id === (int) $user->customer->id)
            || $invoice->reservation?->created_by === $user->id;
    }
}
