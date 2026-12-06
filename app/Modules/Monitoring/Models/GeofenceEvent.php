<?php

namespace App\Modules\Monitoring\Models;

use App\Modules\Branches\Models\Branch;
use App\Modules\Monitoring\Enums\GeofenceEventType;
use App\Shared\Support\Concerns\ScopedByBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GeofenceEvent extends Model
{
    use ScopedByBranch;

    protected $table = 'geofence_events';

    protected $fillable = [
        'vehicle_id',
        'branch_id',
        'geofence_id',
        'vehicle_location_id',
        'event_type',
        'latitude',
        'longitude',
        'detected_at',
        'is_simulated',
    ];

    protected function casts(): array
    {
        return [
            'event_type' => GeofenceEventType::class,
            'latitude' => 'float',
            'longitude' => 'float',
            'detected_at' => 'datetime',
            'is_simulated' => 'boolean',
        ];
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function geofence(): BelongsTo
    {
        return $this->belongsTo(Geofence::class, 'geofence_id');
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(VehicleLocation::class, 'vehicle_location_id');
    }
}
