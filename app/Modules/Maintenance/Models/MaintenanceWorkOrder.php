<?php

namespace App\Modules\Maintenance\Models;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Maintenance\Enums\MaintenanceType;
use App\Modules\Maintenance\Enums\WorkOrderPriority;
use App\Modules\Maintenance\Enums\WorkOrderStatus;
use App\Shared\Support\Concerns\ScopedByBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MaintenanceWorkOrder extends Model
{
    use ScopedByBranch;

    protected $table = 'maintenance_work_orders';

    protected $fillable = [
        'work_order_number',
        'vehicle_id',
        'branch_id',
        'maintenance_schedule_id',
        'maintenance_type',
        'source_type',
        'source_reference_id',
        'title',
        'description',
        'priority',
        'status',
        'assigned_technician_id',
        'opened_by',
        'verified_by',
        'opened_at',
        'started_at',
        'completed_at',
        'verified_at',
        'odometer_at_service',
        'labor_cost',
        'parts_cost',
        'total_cost',
        'downtime_minutes',
        'inspection_passed',
        'result_notes',
    ];

    protected function casts(): array
    {
        return [
            'maintenance_type' => MaintenanceType::class,
            'priority' => WorkOrderPriority::class,
            'status' => WorkOrderStatus::class,
            'opened_at' => 'datetime',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
            'verified_at' => 'datetime',
            'odometer_at_service' => 'decimal:1',
            'labor_cost' => 'decimal:2',
            'parts_cost' => 'decimal:2',
            'total_cost' => 'decimal:2',
            'downtime_minutes' => 'integer',
            'inspection_passed' => 'boolean',
        ];
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(MaintenanceSchedule::class, 'maintenance_schedule_id');
    }

    public function technician(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_technician_id');
    }

    public function opener(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by');
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function sparePartUsages(): HasMany
    {
        return $this->hasMany(MaintenanceSparePartUsage::class, 'work_order_id');
    }
}
