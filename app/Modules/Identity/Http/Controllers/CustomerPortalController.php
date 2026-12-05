<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Identity\Enums\DocumentType;
use App\Modules\Identity\Models\CustomerDocument;
use App\Modules\Identity\Services\CustomerDocumentService;
use App\Modules\Identity\Services\CustomerProfileService;
use App\Modules\Identity\Services\CustomerReviewService;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CustomerPortalController extends Controller
{
    public function show(Request $request, CustomerProfileService $profiles): Response
    {
        $user = $request->user();
        abort_unless($user->can('customer.view-own'), 403);

        $customer = $profiles->getOrCreateForUser($user);
        $customer->load([
            'user:id,name,email,phone,status',
            'documents.mediaAttachment',
            'documents.verifier:id,name',
            'memberships.level',
            'activeMembership.level',
            'reviews',
        ]);

        $reservations = Reservation::query()
            ->with(['branch:id,name', 'returnBranch:id,name'])
            ->where(function ($q) use ($customer, $user) {
                $q->where('customer_id', $customer->id)
                    ->orWhere('created_by', $user->id);
            })
            ->latest('id')
            ->limit(25)
            ->get()
            ->map(fn (Reservation $r) => [
                'id' => $r->id,
                'booking_code' => $r->booking_code,
                'branch_name' => $r->branch?->name ?? '-',
                'return_branch_name' => $r->returnBranch?->name,
                'start_at' => $r->start_at?->toDateTimeString(),
                'end_at' => $r->end_at?->toDateTimeString(),
                'status' => $r->status->value,
                'quoted_total' => $r->quoted_total,
                'currency' => $r->currency,
            ]);

        $rentals = RentalTransaction::query()
            ->with(['vehicle:id,vehicle_code,plate_number,brand,model', 'branch:id,name'])
            ->where('customer_id', $customer->id)
            ->latest('id')
            ->limit(25)
            ->get()
            ->map(fn (RentalTransaction $rt) => [
                'id' => $rt->id,
                'rental_code' => $rt->rental_code,
                'vehicle_label' => $rt->vehicle
                    ? "{$rt->vehicle->brand} {$rt->vehicle->model} ({$rt->vehicle->plate_number})"
                    : '-',
                'branch_name' => $rt->branch?->name ?? '-',
                'status' => is_object($rt->status) ? $rt->status->value : (string) $rt->status,
                'picked_up_at' => $rt->picked_up_at?->toDateTimeString(),
                'returned_at' => $rt->returned_at?->toDateTimeString(),
            ]);

        $invoices = Invoice::query()
            ->where('customer_id', $customer->id)
            ->latest('id')
            ->limit(25)
            ->get()
            ->map(fn (Invoice $inv) => [
                'id' => $inv->id,
                'invoice_number' => $inv->invoice_number,
                'total_amount' => $inv->total_amount,
                'currency' => $inv->currency,
                'status' => is_object($inv->status) ? $inv->status->value : (string) $inv->status,
                'issued_at' => $inv->issued_at?->toDateTimeString(),
            ]);

        return Inertia::render('customer/profile', [
            'customer' => [
                'id' => $customer->id,
                'name' => $customer->user->name,
                'email' => $customer->user->email,
                'phone' => $customer->user->phone,
                'address' => $customer->address,
                'masked_identity_number' => $customer->maskedIdentityNumber(),
                'masked_sim_number' => $customer->maskedSimNumber(),
                'verification_status' => $customer->verification_status->value,
                'account_status' => $customer->account_status->value,
                'active_membership' => $customer->activeMembership ? [
                    'level_code' => $customer->activeMembership->level?->code,
                    'level_name' => $customer->activeMembership->level?->name,
                    'discount_rate' => $customer->activeMembership->level?->discount_rate,
                    'valid_from' => $customer->activeMembership->valid_from?->toDateTimeString(),
                    'valid_until' => $customer->activeMembership->valid_until?->toDateTimeString(),
                ] : null,
            ],
            'documents' => $customer->documents->map(fn (CustomerDocument $doc) => [
                'id' => $doc->id,
                'document_type' => $doc->document_type->value,
                'expires_at' => $doc->expires_at?->toDateString(),
                'verification_status' => $doc->verification_status->value,
                'verified_by' => $doc->verifier?->name,
                'verified_at' => $doc->verified_at?->toDateTimeString(),
                'rejection_reason' => $doc->rejection_reason,
                'mime_type' => $doc->mediaAttachment?->mime_type,
                'size_bytes' => $doc->mediaAttachment?->size_bytes,
                'download_url' => route('customer.documents.download', $doc->id),
            ]),
            'membershipHistory' => $customer->memberships->sortByDesc('valid_from')->values()->map(fn ($m) => [
                'id' => $m->id,
                'level_name' => $m->level?->name ?? '-',
                'discount_rate' => $m->level?->discount_rate,
                'status' => $m->status->value,
                'valid_from' => $m->valid_from?->toDateTimeString(),
                'valid_until' => $m->valid_until?->toDateTimeString(),
                'notes' => $m->notes,
            ]),
            'reservations' => $reservations,
            'rentals' => $rentals,
            'invoices' => $invoices,
            'rentalModuleReady' => Schema::hasTable('rental_transactions'),
            'paymentModuleReady' => Schema::hasTable('payments'),
            'reviews' => $customer->reviews->sortByDesc('id')->values()->map(fn ($rv) => [
                'id' => $rv->id,
                'rental_id' => $rv->rental_id,
                'rating' => $rv->rating,
                'review_text' => $rv->review_text,
                'status' => $rv->status,
                'created_at' => $rv->created_at?->toDateTimeString(),
            ]),
            'documentTypes' => array_map(fn (DocumentType $t) => $t->value, DocumentType::cases()),
        ]);
    }

    public function updateProfile(Request $request, CustomerProfileService $profiles): RedirectResponse
    {
        $user = $request->user();
        $customer = $profiles->getOrCreateForUser($user);
        Gate::authorize('update', $customer);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'max:30'],
            'address' => ['nullable', 'string', 'max:500'],
            'identity_number' => ['nullable', 'string', 'min:8', 'max:32'],
            'sim_number' => ['nullable', 'string', 'min:8', 'max:32'],
        ]);

        $profiles->updateProfile($customer, $data, $user);

        return back()->with('success', 'Profil pelanggan berhasil diperbarui.');
    }

    public function uploadDocument(
        Request $request,
        CustomerProfileService $profiles,
        CustomerDocumentService $documents,
    ): RedirectResponse {
        $user = $request->user();
        $customer = $profiles->getOrCreateForUser($user);
        Gate::authorize('update', $customer);

        $data = $request->validate([
            'document_type' => ['required', Rule::in(array_map(fn (DocumentType $t) => $t->value, DocumentType::cases()))],
            'expires_at' => ['nullable', 'date'],
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ]);

        $documents->upload(
            $customer,
            $request->file('file'),
            DocumentType::from($data['document_type']),
            $data['expires_at'] ?? null,
            $user,
        );

        return back()->with('success', 'Dokumen berhasil diunggah dan menunggu verifikasi.');
    }

    public function downloadDocument(Request $request, CustomerDocument $document, CustomerDocumentService $documents)
    {
        $document->loadMissing('customer', 'mediaAttachment');
        Gate::authorize('view', $document);

        return $documents->downloadResponse($document);
    }

    public function submitReview(
        Request $request,
        CustomerProfileService $profiles,
        CustomerReviewService $reviews,
    ): RedirectResponse {
        $user = $request->user();
        abort_unless($user->can('customer.review-own'), 403);

        $customer = $profiles->getOrCreateForUser($user);

        $data = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'review_text' => ['nullable', 'string', 'max:1000'],
            'rental_id' => ['nullable', 'integer', 'min:1'],
        ]);

        $reviews->submit(
            $customer,
            (int) $data['rating'],
            $data['review_text'] ?? null,
            isset($data['rental_id']) ? (int) $data['rental_id'] : null,
        );

        return back()->with('success', 'Terima kasih, review Anda berhasil dikirim.');
    }
}
