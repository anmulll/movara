<?php

namespace App\Modules\Maintenance\Enums;

enum WorkOrderStatus: string
{
    case Open = 'open';
    case InProgress = 'in_progress';
    case Completed = 'completed';
    case Verified = 'verified';
    case Cancelled = 'cancelled';

    public function blocksRental(): bool
    {
        return in_array($this, [self::Open, self::InProgress, self::Completed], true);
    }
}
