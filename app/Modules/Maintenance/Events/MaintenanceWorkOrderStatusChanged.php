<?php

namespace App\Modules\Maintenance\Events;

use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class MaintenanceWorkOrderStatusChanged
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly MaintenanceWorkOrder $workOrder,
        public readonly string $oldStatus,
        public readonly string $newStatus,
    ) {}
}
