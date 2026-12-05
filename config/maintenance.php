<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Ambang Preventive Maintenance (OPEN decision fallback)
    |--------------------------------------------------------------------------
    | Nilai default untuk menandai jadwal maintenance sebagai "upcoming"
    | sebelum jatuh tempo ("due"). Dapat disesuaikan setelah konfirmasi tim.
    */
    'upcoming_days' => (int) env('MAINTENANCE_UPCOMING_DAYS', 7),
    'upcoming_km' => (float) env('MAINTENANCE_UPCOMING_KM', 500),
];
