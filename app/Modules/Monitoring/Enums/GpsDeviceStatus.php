<?php

namespace App\Modules\Monitoring\Enums;

enum GpsDeviceStatus: string
{
    case Active = 'active';
    case Inactive = 'inactive';
    case Quarantined = 'quarantined';
}
