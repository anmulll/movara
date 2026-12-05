<?php

namespace App\Modules\Maintenance\Enums;

enum ScheduleStatus: string
{
    case Scheduled = 'scheduled';
    case Upcoming = 'upcoming';
    case Due = 'due';
    case Completed = 'completed';
    case Cancelled = 'cancelled';
}
