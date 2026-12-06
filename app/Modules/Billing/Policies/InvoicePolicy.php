<?php

namespace App\Modules\Billing\Policies;

use App\Models\User;
use App\Modules\Billing\Models\Invoice;

class InvoicePolicy
{
    public function view(User $user, Invoice $invoice): bool
    {
        if ($user->can('billing.invoice.view')) {
            return $user->canAccessBranch($invoice->branch_id);
        }

        return $user->can('billing.invoice.view-own') && $this->isOwner($user, $invoice);
    }

    public function createPayment(User $user, Invoice $invoice): bool
    {
        if ($user->can('billing.invoice.create')) {
            return $user->canAccessBranch($invoice->branch_id);
        }

        return $user->can('billing.payment.create-own') && $this->isOwner($user, $invoice);
    }

    private function isOwner(User $user, Invoice $invoice): bool
    {
        if ($invoice->created_by === $user->id) {
            return true;
        }

        if ($user->customer !== null && (int) $invoice->customer_id === (int) $user->customer->id) {
            return true;
        }

        return $invoice->reservation?->created_by === $user->id;
    }
}
