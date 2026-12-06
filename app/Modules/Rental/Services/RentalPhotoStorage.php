<?php

namespace App\Modules\Rental\Services;

use App\Shared\Media\Models\MediaAttachment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;

/** Menyimpan foto pickup/return/kerusakan ke disk privat + tabel bersama media_attachments. */
class RentalPhotoStorage
{
    public const DISK = 'local';

    /**
     * @param  list<UploadedFile>  $files
     * @return list<MediaAttachment>
     */
    public function store(Model $owner, array $files, ?int $actorId): array
    {
        $saved = [];

        foreach ($files as $file) {
            $extension = $file->getClientOriginalExtension() ?: 'jpg';
            $path = $file->storeAs(
                'rental-photos/'.Str::kebab(class_basename($owner)).'/'.$owner->getKey(),
                Str::uuid()->toString().'.'.$extension,
                self::DISK,
            );

            $saved[] = MediaAttachment::create([
                'owner_type' => $owner->getMorphClass(),
                'owner_id' => $owner->getKey(),
                'uploaded_by' => $actorId,
                'storage_disk' => self::DISK,
                'storage_path' => $path,
                'mime_type' => $file->getMimeType() ?? 'application/octet-stream',
                'size_bytes' => $file->getSize(),
                'checksum' => hash_file('sha256', $file->getRealPath()),
            ]);
        }

        return $saved;
    }
}
