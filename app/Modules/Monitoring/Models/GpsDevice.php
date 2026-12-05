<?php

namespace App\Modules\Monitoring\Models;

use App\Modules\Branches\Models\Branch;
use App\Modules\Monitoring\Enums\GpsDeviceStatus;
use App\Shared\Support\Concerns\ScopedByBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GpsDevice extends Model
{
    use ScopedByBranch;

    protected $table = 'gps_devices';

    protected $fillable = [
        'provider_code',
        'device_uid',
        'vehicle_id',
        'branch_id',
        'status',
        'is_simulated',
        'last_seen_at',
        'metadata_json',
    ];

    protected function casts(): array
    {
        return [
            'status' => GpsDeviceStatus::class,
            'is_simulated' => 'boolean',
            'last_seen_at' => 'datetime',
            'metadata_json' => 'array',
        ];
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function locations(): HasMany
    {
        return $this->hasMany(VehicleLocation::class, 'gps_device_id');
    }
}
