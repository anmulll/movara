<?php

namespace App\Modules\Monitoring\Models;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Shared\Support\Concerns\ScopedByBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Geofence extends Model
{
    use ScopedByBranch;

    protected $table = 'geofences';

    protected $fillable = [
        'branch_id',
        'name',
        'description',
        'geometry_geojson',
        'is_active',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'geometry_geojson' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function events(): HasMany
    {
        return $this->hasMany(GeofenceEvent::class, 'geofence_id');
    }
}
