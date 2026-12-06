<?php

namespace App\Modules\Maintenance\Events;

use App\Modules\Maintenance\Models\MaintenanceSchedule;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Event untuk dikonsumsi modul Notification (event contract maintenance due).
 */
class MaintenanceScheduleDue
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly MaintenanceSchedule $schedule,
        public readonly string $triggerReason,
    ) {}
}
