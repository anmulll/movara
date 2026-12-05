<?php

namespace App\Modules\Fleet\Models;

use App\Models\User;
use App\Modules\Fleet\Enums\VehicleStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VehicleStatusHistory extends Model
{
    protected $fillable = [
        'vehicle_id', 'from_status', 'to_status', 'reason',
        'source_type', 'source_id', 'changed_by', 'changed_at',
    ];

    protected function casts(): array
    {
        return [
            'from_status' => VehicleStatus::class,
            'to_status' => VehicleStatus::class,
            'changed_at' => 'datetime',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by');
    }
}
