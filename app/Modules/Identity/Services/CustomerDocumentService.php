<?php

namespace App\Modules\Identity\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Identity\Enums\DocumentType;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerDocument;
use App\Shared\Media\Models\MediaAttachment;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class CustomerDocumentService
{
    public const PRIVATE_DISK = 'local';

    public function __construct(private readonly AuditLogger $audit) {}

    public function upload(
        Customer $customer,
        UploadedFile $file,
        DocumentType $type,
        ?string $expiresAt = null,
        ?User $actor = null,
    ): CustomerDocument {
        return DB::transaction(function () use ($customer, $file, $type, $expiresAt, $actor) {
            $extension = $file->getClientOriginalExtension() ?: 'bin';
            $filename = Str::uuid()->toString().'.'.$extension;
            $directory = "customer-documents/{$customer->id}";
            $path = $file->storeAs($directory, $filename, self::PRIVATE_DISK);

            $checksum = hash_file('sha256', $file->getRealPath());

            $media = MediaAttachment::create([
                'owner_type' => Customer::class,
                'owner_id' => $customer->id,
                'uploaded_by' => $actor?->id ?? $customer->user_id,
                'storage_disk' => self::PRIVATE_DISK,
                'storage_path' => $path,
                'mime_type' => $file->getMimeType() ?? 'application/octet-stream',
                'size_bytes' => $file->getSize(),
                'checksum' => $checksum,
            ]);

            $document = CustomerDocument::create([
                'customer_id' => $customer->id,
                'media_attachment_id' => $media->id,
                'document_type' => $type->value,
                'expires_at' => $expiresAt,
                'verification_status' => VerificationStatus::Pending->value,
            ]);

            if ($customer->verification_status !== VerificationStatus::Verified) {
                $customer->verification_status = VerificationStatus::Pending;
                $customer->save();
            }

            $this->audit->record(
                'customer.document.upload',
                'identity',
                $document,
                new: [
                    'customer_id' => $customer->id,
                    'document_type' => $type->value,
                    'verification_status' => VerificationStatus::Pending->value,
                ],
                userId: $actor?->id ?? $customer->user_id,
            );

            return $document->load('mediaAttachment');
        });
    }

    public function downloadResponse(CustomerDocument $document)
    {
        $media = $document->mediaAttachment;
        abort_unless($media && Storage::disk($media->storage_disk)->exists($media->storage_path), 404);

        return Storage::disk($media->storage_disk)->response($media->storage_path, null, [
            'Content-Type' => $media->mime_type,
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
