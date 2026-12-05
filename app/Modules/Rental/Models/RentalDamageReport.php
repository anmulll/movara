<?php

namespace App\Modules\Rental\Models;

use App\Models\User;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Rental\Enums\DamageSeverity;
use App\Shared\Media\Models\MediaAttachment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class RentalDamageReport extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'severity' => DamageSeverity::class,
            'estimated_cost' => 'decimal:2',
            'reported_at' => 'datetime',
        ];
    }

    public function rentalTransaction(): BelongsTo
    {
        return $this->belongsTo(RentalTransaction::class);
    }

    public function inspection(): BelongsTo
    {
        return $this->belongsTo(RentalInspection::class, 'rental_inspection_id');
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class)->withTrashed();
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by');
    }

    public function photos(): MorphMany
    {
        return $this->morphMany(MediaAttachment::class, 'owner');
    }
}
