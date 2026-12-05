<?php

namespace App\Modules\Billing\Enums;

enum RefundStatus: string
{
    case Requested = 'REQUESTED';
    case Approved = 'APPROVED';
    case Rejected = 'REJECTED';
    case Processed = 'PROCESSED';
    case Failed = 'FAILED';
}
