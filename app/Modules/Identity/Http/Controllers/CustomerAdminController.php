<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerDocument;
use App\Modules\Identity\Models\MembershipLevel;
use App\Modules\Identity\Services\CustomerMembershipService;
use App\Modules\Identity\Services\CustomerVerificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CustomerAdminController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Customer::class);

        $customers = Customer::query()
            ->with(['user:id,name,email,phone', 'activeMembership.level', 'documents'])
            ->latest('id')
            ->limit(100)
            ->get()
            ->map(fn (Customer $c) => [
                'id' => $c->id,
                'name' => $c->user?->name ?? '-',
                'email' => $c->user?->email ?? '-',
                'phone' => $c->user?->phone,
                'verification_status' => $c->verification_status->value,
                'account_status' => $c->account_status->value,
                'membership_name' => $c->activeMembership?->level?->name,
                'pending_documents_count' => $c->documents->where('verification_status', VerificationStatus::Pending)->count(),
                'documents' => $c->documents->map(fn (CustomerDocument $d) => [
                    'id' => $d->id,
                    'document_type' => $d->document_type->value,
                    'expires_at' => $d->expires_at?->toDateString(),
                    'verification_status' => $d->verification_status->value,
                    'rejection_reason' => $d->rejection_reason,
                    'download_url' => route('customer.documents.download', $d->id),
                ])->values()->all(),
            ]);

        return Inertia::render('admin/customers/index', [
            'customers' => $customers,
            'membershipLevels' => MembershipLevel::query()
                ->where('is_active', true)
                ->orderBy('discount_rate')
                ->get(['id', 'code', 'name', 'discount_rate']),
            'accountStatuses' => array_map(fn (AccountStatus $s) => $s->value, AccountStatus::cases()),
            'canVerify' => $request->user()->can('customer.verify'),
            'canManageMembership' => $request->user()->can('customer.manage-membership'),
            'canManageStatus' => $request->user()->can('customer.manage-status'),
        ]);
    }

    public function verifyDocument(
        Request $request,
        CustomerDocument $document,
        CustomerVerificationService $verification,
    ): RedirectResponse {
        Gate::authorize('verify', $document);

        $data = $request->validate([
            'decision' => ['required', Rule::in([VerificationStatus::Verified->value, VerificationStatus::Rejected->value])],
            'rejection_reason' => ['nullable', 'string', 'max:255'],
        ]);

        $verification->verifyDocument(
            $document,
            VerificationStatus::from($data['decision']),
            $request->user(),
            $data['rejection_reason'] ?? null,
        );

        return back()->with('success', 'Status verifikasi dokumen berhasil diperbarui.');
    }

    public function assignMembership(
        Request $request,
        Customer $customer,
        CustomerMembershipService $memberships,
    ): RedirectResponse {
        Gate::authorize('manageMembership', $customer);

        $data = $request->validate([
            'membership_level_id' => ['required', 'integer', 'exists:membership_levels,id'],
            'valid_until' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        $level = MembershipLevel::query()->findOrFail($data['membership_level_id']);

        $memberships->assignLevel(
            $customer,
            $level,
            $request->user(),
            ! empty($data['valid_until']) ? now()->parse($data['valid_until']) : null,
            $data['notes'] ?? null,
        );

        return back()->with('success', "Membership {$level->name} berhasil ditetapkan.");
    }

    public function updateStatus(
        Request $request,
        Customer $customer,
        CustomerMembershipService $memberships,
    ): RedirectResponse {
        Gate::authorize('manageStatus', $customer);

        $data = $request->validate([
            'account_status' => ['required', Rule::in(array_map(fn (AccountStatus $s) => $s->value, AccountStatus::cases()))],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $memberships->updateAccountStatus(
            $customer,
            AccountStatus::from($data['account_status']),
            $request->user(),
            $data['reason'] ?? null,
        );

        return back()->with('success', 'Status akun pelanggan berhasil diperbarui.');
    }
}
