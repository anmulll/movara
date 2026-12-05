<?php

namespace App\Modules\Rental\Models;

use App\Models\User;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Rental\Enums\InspectionType;
use App\Shared\Media\Models\MediaAttachment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class RentalInspection extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'type' => InspectionType::class,
            'condition' => VehicleCondition::class,
            'inspected_at' => 'datetime',
            'odometer_km' => 'integer',
            'fuel_level_percent' => 'integer',
            'checklist' => 'array',
        ];
    }

    public function rentalTransaction(): BelongsTo
    {
        return $this->belongsTo(RentalTransaction::class);
    }

    public function inspector(): BelongsTo
    {
        return $this->belongsTo(User::class, 'inspected_by');
    }

    public function damageReports(): HasMany
    {
        return $this->hasMany(RentalDamageReport::class);
    }

    /** Foto dokumentasi kendaraan (tabel bersama media_attachments). */
    public function photos(): MorphMany
    {
        return $this->morphMany(MediaAttachment::class, 'owner');
    }
}
