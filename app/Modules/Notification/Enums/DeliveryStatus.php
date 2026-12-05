<?php

namespace App\Modules\Notification\Enums;

enum DeliveryStatus: string
{
    case Pending = 'pending';
    case Sent = 'sent';
    case Failed = 'failed';
    case Unconfigured = 'unconfigured';
}
