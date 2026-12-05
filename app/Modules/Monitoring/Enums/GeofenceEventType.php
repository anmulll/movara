<?php

namespace App\Modules\Monitoring\Enums;

enum GeofenceEventType: string
{
    case Entered = 'entered';
    case Exited = 'exited';
}
