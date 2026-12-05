<?php

namespace App\Modules\Maintenance\Models;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Maintenance\Enums\ScheduleStatus;
use App\Shared\Support\Concerns\ScopedByBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MaintenanceSchedule extends Model
{
    use ScopedByBranch;

    protected $table = 'maintenance_schedules';

    protected $fillable = [
        'vehicle_id',
        'branch_id',
        'maintenance_type',
        'interval_days',
        'interval_km',
        'last_service_at',
        'last_service_odometer_km',
        'due_date',
        'due_odometer_km',
        'last_known_odometer_km',
        'status',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'status' => ScheduleStatus::class,
            'interval_days' => 'integer',
            'interval_km' => 'decimal:1',
            'last_service_at' => 'datetime',
            'last_service_odometer_km' => 'decimal:1',
            'due_date' => 'datetime',
            'due_odometer_km' => 'decimal:1',
            'last_known_odometer_km' => 'decimal:1',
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

    public function workOrders(): HasMany
    {
        return $this->hasMany(MaintenanceWorkOrder::class, 'maintenance_schedule_id');
    }
}
