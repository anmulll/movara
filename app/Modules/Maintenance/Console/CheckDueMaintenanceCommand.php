<?php

namespace App\Modules\Maintenance\Console;

use App\Modules\Maintenance\Services\PreventiveScheduleService;
use Illuminate\Console\Command;

class CheckDueMaintenanceCommand extends Command
{
    protected $signature = 'maintenance:check-due';

    protected $description = 'Evaluasi jadwal preventive maintenance yang upcoming atau jatuh tempo (due)';

    public function handle(PreventiveScheduleService $service): int
    {
        $newlyDue = $service->evaluateDueSchedules();
        $this->info("Evaluasi selesai. Jadwal baru berstatus due: {$newlyDue}");

        return self::SUCCESS;
    }
}
