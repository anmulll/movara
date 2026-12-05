<?php

namespace App\Modules\Maintenance\Enums;

enum MaintenanceType: string
{
    case Preventive = 'preventive';
    case Corrective = 'corrective';
}
