<?php

namespace App\Modules\Billing\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Billing\Exceptions\BillingException;
use App\Modules\Billing\Models\Payment;
use App\Modules\Billing\Models\Refund;
use App\Modules\Billing\Services\RefundService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class RefundController extends Controller
{
    public function store(Request $request, Payment $payment, RefundService $refunds): RedirectResponse
    {
        $payment->loadMissing('invoice.reservation');
        Gate::authorize('request', [Refund::class, $payment]);

        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:1'],
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);

        try {
            $refund = $refunds->request(
                paymentId: $payment->id,
                amount: (string) $data['amount'],
                reason: $data['reason'],
                actorId: $request->user()->id,
            );

            return back()->with('success', "Permintaan refund {$refund->refund_reference} berhasil diajukan.");
        } catch (BillingException $e) {
            return back()->with('error', $e->getMessage());
        }
    }

    public function approve(Request $request, Refund $refund, RefundService $refunds): RedirectResponse
    {
        $refund->loadMissing('payment.invoice');
        Gate::authorize('decide', $refund);

        $data = $request->validate([
            'provider_refund_reference' => ['nullable', 'string', 'max:100'],
        ]);

        try {
            $updated = $refunds->approveAndProcess(
                refundId: $refund->id,
                approverId: $request->user()->id,
                providerRefundReference: $data['provider_refund_reference'] ?? null,
            );

            return back()->with('success', "Refund {$updated->refund_reference} telah disetujui dan diproses.");
        } catch (BillingException $e) {
            return back()->with('error', $e->getMessage());
        }
    }

    public function reject(Request $request, Refund $refund, RefundService $refunds): RedirectResponse
    {
        $refund->loadMissing('payment.invoice');
        Gate::authorize('decide', $refund);

        $data = $request->validate([
            'rejection_reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);

        try {
            $updated = $refunds->reject(
                refundId: $refund->id,
                approverId: $request->user()->id,
                rejectionReason: $data['rejection_reason'],
            );

            return back()->with('success', "Permintaan refund {$updated->refund_reference} ditolak.");
        } catch (BillingException $e) {
            return back()->with('error', $e->getMessage());
        }
    }
}
