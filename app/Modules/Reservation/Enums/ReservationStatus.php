<?php

namespace App\Modules\Reservation\Enums;

enum ReservationStatus: string
{
    case PendingPayment = 'pending_payment';
    case Booked = 'booked';
    case Confirmed = 'confirmed';
    case Cancelled = 'cancelled'; // OPEN: belum disahkan policy final
    case Expired = 'expired';     // OPEN: belum disahkan policy final
}
