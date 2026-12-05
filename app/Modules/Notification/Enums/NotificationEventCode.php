<?php

namespace App\Modules\Notification\Enums;

enum NotificationEventCode: string
{
    case BookingCreated = 'booking.created';
    case BookingStatusChanged = 'booking.status_changed';
    case PaymentPaid = 'payment.paid';
    case PaymentFailed = 'payment.failed';
    case PickupReminder = 'rental.pickup_reminder';
    case ReturnReminder = 'rental.return_reminder';
    case MaintenanceDue = 'maintenance.due';
    case RiskFlagged = 'risk.flagged';
    case GeofenceExited = 'geofence.exited';
}
