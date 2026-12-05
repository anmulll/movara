<?php

namespace App\Modules\Reservation\Enums;

enum ReservationStatus: string
{
    case PendingPayment = 'pending_payment';
    case Booked = 'booked';
    case Confirmed = 'confirmed';
    case OnHold = 'on_hold';
    case Cancelled = 'cancelled';
    case Expired = 'expired';
}