<?php

namespace App\Modules\Identity\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Identity\Enums\DocumentType;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerDocument;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CustomerVerificationService
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function verifyDocument(
        CustomerDocument $document,
        VerificationStatus $decision,
        User $verifier,
        ?string $rejectionReason = null,
    ): CustomerDocument {
        if (! in_array($decision, [VerificationStatus::Verified, VerificationStatus::Rejected], true)) {
            throw ValidationException::withMessages([
                'decision' => 'Keputusan verifikasi harus verified atau rejected.',
            ]);
        }

        if ($decision === VerificationStatus::Rejected && blank($rejectionReason)) {
            throw ValidationException::withMessages([
                'rejection_reason' => 'Alasan penolakan wajib diisi ketika dokumen ditolak.',
            ]);
        }

        return DB::transaction(function () use ($document, $decision, $verifier, $rejectionReason) {
            $oldStatus = $document->verification_status->value;

            $document->verification_status = $decision;
            $document->verified_by = $verifier->id;
            $document->verified_at = now();
            $document->rejection_reason = $decision === VerificationStatus::Rejected ? $rejectionReason : null;
            $document->save();

            $customer = $document->customer()->lockForUpdate()->firstOrFail();
            $oldCustomerStatus = $customer->verification_status->value;
            $newCustomerStatus = $this->resolveCustomerVerificationStatus($customer);

            if ($oldCustomerStatus !== $newCustomerStatus->value) {
                $customer->verification_status = $newCustomerStatus;
                $customer->save();
            }

            $this->audit->record(
                'customer.document.verify',
                'identity',
                $document,
                old: ['verification_status' => $oldStatus],
                new: [
                    'verification_status' => $decision->value,
                    'customer_verification_status' => $newCustomerStatus->value,
                    'rejection_reason' => $document->rejection_reason,
                ],
                userId: $verifier->id,
            );

            return $document->fresh(['customer', 'verifier']);
        });
    }

    private function resolveCustomerVerificationStatus(Customer $customer): VerificationStatus
    {
        $docs = $customer->documents()->get();

        $hasVerifiedIdentity = $docs->contains(fn (CustomerDocument $d) => in_array($d->document_type, [DocumentType::IdentityCard, DocumentType::Passport], true)
            && $d->verification_status === VerificationStatus::Verified
            && ($d->expires_at === null || $d->expires_at->isFuture() || $d->expires_at->isToday()));

        $hasVerifiedLicense = $docs->contains(fn (CustomerDocument $d) => $d->document_type === DocumentType::DriverLicense
            && $d->verification_status === VerificationStatus::Verified
            && ($d->expires_at === null || $d->expires_at->isFuture() || $d->expires_at->isToday()));

        if ($hasVerifiedIdentity && $hasVerifiedLicense) {
            return VerificationStatus::Verified;
        }

        if ($docs->contains(fn (CustomerDocument $d) => $d->verification_status === VerificationStatus::Pending)) {
            return VerificationStatus::Pending;
        }

        if ($docs->contains(fn (CustomerDocument $d) => $d->verification_status === VerificationStatus::Rejected)) {
            return VerificationStatus::Rejected;
        }

        return VerificationStatus::Unverified;
    }
}
