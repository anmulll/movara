<?php

namespace App\Modules\Billing\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Exceptions\BillingException;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\InvoiceItem;
use App\Modules\Billing\Models\Payment;
use App\Modules\Billing\Models\PaymentNotification;
use App\Modules\Billing\Models\Refund;
use App\Modules\Billing\Services\CreateInvoiceForReservation;
use App\Modules\Billing\Services\CreatePaymentRequest;
use App\Modules\Billing\Services\ReconcilePaymentStatus;
use App\Modules\Branches\Models\Branch;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class BillingController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless(
            $user->can('billing.invoice.view')
                || $user->can('billing.invoice.view-own')
                || $user->can('billing.payment.view')
                || $user->can('billing.payment.view-own'),
            403
        );

        $statusFilter = strtoupper(trim((string) $request->query('status', '')));
        $validStatuses = array_map(fn (InvoiceStatus $s) => $s->value, InvoiceStatus::cases());

        $query = Invoice::query()
            ->with([
                'reservation:id,booking_code,status,start_at,end_at,created_by',
                'payments' => fn ($q) => $q->latest('id'),
            ])
            ->latest('id');

        if ($user->can('billing.invoice.view') || $user->can('billing.payment.view')) {
            $query->visibleTo($user);
        } else {
            $customerId = $user->customer?->id;
            $query->where(function ($q) use ($user, $customerId) {
                $q->where('created_by', $user->id)
                    ->orWhereHas('reservation', fn ($rq) => $rq->where('created_by', $user->id));
                if ($customerId !== null) {
                    $q->orWhere('customer_id', $customerId);
                }
            });
        }

        if ($statusFilter !== '' && in_array($statusFilter, $validStatuses, true)) {
            $query->where('status', $statusFilter);
        } else {
            $statusFilter = '';
        }

        $branches = Branch::query()->get(['id', 'code', 'name'])->keyBy('id');

        $invoices = $query->limit(50)->get()->map(function (Invoice $invoice) use ($user, $branches) {
            $latestPayment = $invoice->payments->first();

            return [
                'id' => $invoice->id,
                'invoice_number' => $invoice->invoice_number,
                'reservation_id' => $invoice->reservation_id,
                'booking_code' => $invoice->reservation?->booking_code,
                'branch_name' => $branches->get($invoice->branch_id)?->name ?? "Cabang #{$invoice->branch_id}",
                'total_amount' => $invoice->total_amount,
                'currency' => $invoice->currency,
                'status' => $invoice->status->value,
                'issued_at' => $invoice->issued_at?->format('Y-m-d H:i'),
                'due_at' => $invoice->due_at?->format('Y-m-d H:i'),
                'paid_at' => $invoice->paid_at?->format('Y-m-d H:i'),
                'can_pay' => $invoice->status->isPayable() && $user->can('createPayment', $invoice),
                'latest_payment' => $latestPayment ? [
                    'merchant_order_id' => $latestPayment->merchant_order_id,
                    'status' => $latestPayment->status->value,
                    'provider_reference' => $latestPayment->provider_reference,
                    'verified_at' => $latestPayment->verified_at?->format('Y-m-d H:i'),
                ] : null,
            ];
        });

        return Inertia::render('billing/index', [
            'invoices' => $invoices,
            'statusFilter' => $statusFilter,
            'availableStatuses' => $validStatuses,
        ]);
    }

    public function show(Request $request, Invoice $invoice): Response
    {
        Gate::authorize('view', $invoice);

        $invoice->load([
            'items' => fn ($q) => $q->orderBy('id'),
            'payments' => fn ($q) => $q->with([
                'refunds' => fn ($rq) => $rq->with(['requester:id,name', 'approver:id,name'])->latest('id'),
                'notifications' => fn ($nq) => $nq->latest('id'),
            ])->latest('id'),
            'reservation:id,booking_code,status,start_at,end_at,hold_expires_at,created_by',
            'branch:id,code,name',
        ]);

        $user = $request->user();
        $canViewNotifications = $user->can('billing.payment.view') && $user->canAccessBranch($invoice->branch_id);
        $canReconcile = $user->can('billing.payment.reconcile') && $user->canAccessBranch($invoice->branch_id);

        return Inertia::render('billing/show', [
            'invoice' => [
                'id' => $invoice->id,
                'invoice_number' => $invoice->invoice_number,
                'customer_id' => $invoice->customer_id,
                'reservation_id' => $invoice->reservation_id,
                'booking_code' => $invoice->reservation?->booking_code,
                'reservation_status' => $invoice->reservation?->status?->value,
                'branch_name' => $invoice->branch?->name ?? "Cabang #{$invoice->branch_id}",
                'subtotal' => $invoice->subtotal,
                'discount_total' => $invoice->discount_total,
                'additional_charges' => $invoice->additional_charges,
                'total_amount' => $invoice->total_amount,
                'currency' => $invoice->currency,
                'status' => $invoice->status->value,
                'issued_at' => $invoice->issued_at?->format('Y-m-d H:i'),
                'due_at' => $invoice->due_at?->format('Y-m-d H:i'),
                'paid_at' => $invoice->paid_at?->format('Y-m-d H:i'),
                'can_pay' => $invoice->status->isPayable() && $user->can('createPayment', $invoice),
                'can_view_notifications' => $canViewNotifications,
                'items' => $invoice->items->map(fn (InvoiceItem $item) => [
                    'id' => $item->id,
                    'source_type' => $item->source_type,
                    'description' => $item->description,
                    'quantity' => $item->quantity,
                    'unit_amount' => $item->unit_amount,
                    'line_total' => $item->line_total,
                ])->all(),
                'payments' => $invoice->payments->map(fn (Payment $p) => [
                    'id' => $p->id,
                    'provider_code' => $p->provider_code,
                    'merchant_order_id' => $p->merchant_order_id,
                    'provider_reference' => $p->provider_reference,
                    'payment_url' => $p->payment_url,
                    'amount' => $p->amount,
                    'currency' => $p->currency,
                    'status' => $p->status->value,
                    'expires_at' => $p->expires_at?->format('Y-m-d H:i'),
                    'verified_at' => $p->verified_at?->format('Y-m-d H:i'),
                    'failure_reason' => $p->failure_reason,
                    'created_at' => $p->created_at?->format('Y-m-d H:i'),
                    'can_reconcile' => $canReconcile && $p->status === PaymentStatus::Pending,
                    'can_request_refund' => $p->status === PaymentStatus::Paid && $user->can('request', [Refund::class, $p]),
                    'refunds' => $p->refunds->map(fn (Refund $rf) => [
                        'id' => $rf->id,
                        'refund_reference' => $rf->refund_reference,
                        'amount' => $rf->amount,
                        'currency' => $rf->currency,
                        'status' => $rf->status->value,
                        'reason' => $rf->reason,
                        'provider_refund_reference' => $rf->provider_refund_reference,
                        'requested_by_name' => $rf->requester?->name,
                        'approved_by_name' => $rf->approver?->name,
                        'approved_at' => $rf->approved_at?->format('Y-m-d H:i'),
                        'processed_at' => $rf->processed_at?->format('Y-m-d H:i'),
                        'rejection_reason' => $rf->rejection_reason,
                        'can_decide' => $rf->status->value === 'REQUESTED' && $user->can('decide', $rf),
                    ])->all(),
                ])->all(),
                'notifications' => $canViewNotifications
                    ? $invoice->payments->flatMap(fn (Payment $p) => $p->notifications)
                        ->sortByDesc('id')
                        ->values()
                        ->map(fn (PaymentNotification $n) => [
                            'id' => $n->id,
                            'provider_event_key' => $n->provider_event_key,
                            'signature_valid' => $n->signature_valid,
                            'processing_status' => $n->processing_status,
                            'error_message' => $n->error_message,
                            'received_at' => $n->received_at?->format('Y-m-d H:i:s'),
                            'processed_at' => $n->processed_at?->format('Y-m-d H:i:s'),
                        ])->all()
                    : [],
            ],
        ]);
    }

    public function createFromReservation(
        Request $request,
        Reservation $reservation,
        CreateInvoiceForReservation $creator,
    ): RedirectResponse {
        $user = $request->user();

        $canCreateStaff = $user->can('billing.invoice.create') && $user->canAccessBranch($reservation->branch_id);
        $canCreateOwn = $user->can('billing.payment.create-own') && $reservation->created_by === $user->id;
        abort_unless($canCreateStaff || $canCreateOwn, 403);

        if (in_array($reservation->status, [ReservationStatus::Cancelled, ReservationStatus::Expired], true)) {
            return back()->with('error', 'Reservasi yang dibatalkan atau kedaluwarsa tidak dapat dibuatkan invoice.');
        }

        $overrideAmount = null;
        if ($canCreateStaff && $reservation->quoted_total === null && $request->filled('override_amount')) {
            $validated = $request->validate([
                'override_amount' => ['required', 'numeric', 'min:1000'],
            ]);
            $overrideAmount = (string) $validated['override_amount'];
        }

        try {
            $invoice = $creator->handle(
                reservationId: $reservation->id,
                actorId: $user->id,
                overrideAmount: $overrideAmount,
            );

            return redirect()
                ->route('billing.invoices.show', $invoice)
                ->with('success', "Invoice {$invoice->invoice_number} siap untuk pembayaran.");
        } catch (BillingException $e) {
            return back()->with('error', $e->getMessage());
        }
    }

    public function createPayment(
        Request $request,
        Invoice $invoice,
        CreatePaymentRequest $creator,
    ): SymfonyResponse {
        Gate::authorize('createPayment', $invoice);

        $user = $request->user();
        $returnUrl = config('doku.return_url')
            ?: route('billing.payments.return', ['invoice' => $invoice->id]);
        $notificationUrl = config('doku.notification_url')
            ?: route('webhooks.doku.notification');

        try {
            $payment = $creator->handle(
                invoiceId: $invoice->id,
                customerName: $user->name,
                customerEmail: $user->email,
                returnUrl: $returnUrl,
                notificationUrl: $notificationUrl,
                actorId: $user->id,
            );

            if ($request->boolean('redirect_to_gateway', true)) {
                return Inertia::location($payment->payment_url);
            }

            return redirect()
                ->route('billing.invoices.show', $invoice)
                ->with('success', "Payment request {$payment->merchant_order_id} dibuat.");
        } catch (BillingException $e) {
            return back()->with('error', $e->getMessage());
        }
    }

    public function reconcilePayment(
        Request $request,
        Payment $payment,
        ReconcilePaymentStatus $reconciler,
    ): RedirectResponse {
        $payment->loadMissing('invoice');
        $user = $request->user();
        abort_unless(
            $user->can('billing.payment.reconcile') && $user->canAccessBranch($payment->invoice->branch_id),
            403
        );

        try {
            $updated = $reconciler->handle($payment->id, $user->id);

            return back()->with('success', "Status {$updated->merchant_order_id} berhasil direkonsiliasi: {$updated->status->value}.");
        } catch (BillingException $e) {
            return back()->with('error', $e->getMessage());
        }
    }

    /**
     * Halaman return dari DOKU Checkout.
     * ATURAN KETAT: return URL browser TIDAK BOLEH mengubah status payment/invoice menjadi PAID.
     */
    public function paymentReturn(Request $request): Response
    {
        $invoiceId = $request->query('invoice');
        $orderId = $request->query('order_id');
        $invoice = null;
        $payment = null;

        if ($invoiceId !== null) {
            $candidate = Invoice::query()->with(['payments' => fn ($q) => $q->latest('id'), 'reservation:id,booking_code,status'])->find((int) $invoiceId);
            if ($candidate !== null && $request->user()->can('view', $candidate)) {
                $invoice = $candidate;
                $payment = $candidate->payments->first();
            }
        } elseif ($orderId !== null) {
            $candidatePayment = Payment::query()->with('invoice.reservation:id,booking_code,status')->where('merchant_order_id', (string) $orderId)->first();
            if ($candidatePayment !== null && $request->user()->can('view', $candidatePayment)) {
                $payment = $candidatePayment;
                $invoice = $candidatePayment->invoice;
            }
        }

        return Inertia::render('billing/return', [
            'invoice' => $invoice ? [
                'id' => $invoice->id,
                'invoice_number' => $invoice->invoice_number,
                'booking_code' => $invoice->reservation?->booking_code,
                'total_amount' => $invoice->total_amount,
                'currency' => $invoice->currency,
                'status' => $invoice->status->value,
                'paid_at' => $invoice->paid_at?->format('Y-m-d H:i'),
            ] : null,
            'payment' => $payment ? [
                'merchant_order_id' => $payment->merchant_order_id,
                'status' => $payment->status->value,
                'provider_reference' => $payment->provider_reference,
                'verified_at' => $payment->verified_at?->format('Y-m-d H:i'),
            ] : null,
        ]);
    }
}
