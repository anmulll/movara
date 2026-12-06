<?php

namespace App\Modules\Monitoring\Models;

use App\Modules\Branches\Models\Branch;
use App\Shared\Support\Concerns\ScopedByBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VehicleLocation extends Model
{
    use ScopedByBranch;

    protected $table = 'vehicle_locations';

    protected $fillable = [
        'vehicle_id',
        'gps_device_id',
        'branch_id',
        'latitude',
        'longitude',
        'speed',
        'heading',
        'source_timestamp',
        'received_at',
        'is_simulated',
        'payload_hash',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'speed' => 'float',
            'heading' => 'float',
            'source_timestamp' => 'datetime',
            'received_at' => 'datetime',
            'is_simulated' => 'boolean',
        ];
    }

    public function device(): BelongsTo
    {
        return $this->belongsTo(GpsDevice::class, 'gps_device_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function geofenceEvents(): HasMany
    {
        return $this->hasMany(GeofenceEvent::class, 'vehicle_location_id');
    }
}
