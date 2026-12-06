<?php

namespace App\Modules\Billing\Policies;

use App\Models\User;
use App\Modules\Billing\Models\Payment;
use App\Modules\Billing\Models\Refund;

class RefundPolicy
{
    public function request(User $user, Payment $payment): bool
    {
        $invoice = $payment->invoice;
        if ($invoice === null) {
            return false;
        }

        if ($user->can('billing.refund.request')) {
            return $user->canAccessBranch($invoice->branch_id);
        }

        if (! $user->can('billing.refund.request-own')) {
            return false;
        }

        return $payment->created_by === $user->id
            || $invoice->created_by === $user->id
            || ($user->customer !== null && (int) $invoice->customer_id === (int) $user->customer->id)
            || $invoice->reservation?->created_by === $user->id;
    }

    public function decide(User $user, Refund $refund): bool
    {
        $invoice = $refund->payment?->invoice;
        if ($invoice === null) {
            return false;
        }

        return $user->can('billing.refund.approve') && $user->canAccessBranch($invoice->branch_id);
    }
}
