<?php

namespace App\Modules\Maintenance\Models;

use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Models\Vehicle;
use App\Shared\Support\Concerns\ScopedByBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MaintenancePrediction extends Model
{
    use ScopedByBranch;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'recommended_due_date' => 'date',
            'input_snapshot_json' => 'array',
            'generated_at' => 'datetime',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(MaintenanceSchedule::class, 'followed_up_schedule_id');
    }
}
