<?php

namespace App\Modules\Monitoring\Events;

use App\Modules\Monitoring\Models\GeofenceEvent;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Event kontrak untuk dikonsumsi modul Notification saat kendaraan masuk/keluar geofence.
 */
class GeofenceEventDetected
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly GeofenceEvent $event,
    ) {}
}
