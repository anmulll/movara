<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Konfigurasi GPS & Vehicle Monitoring (OPEN decisions fallback)
    |--------------------------------------------------------------------------
    | Provider GPS dan map tile belum ditetapkan final (OD-05 / OD-07).
    */
    'stale_minutes' => (int) env('GPS_STALE_MINUTES', 15),

    // Token opsional untuk endpoint ingest provider eksternal (kosongkan di lokal jika belum aktif)
    'ingest_token' => env('GPS_INGEST_TOKEN'),

    // Style/tile peta MapLibre (TBD: isi via env bila provider tile dipilih)
    'map_style_url' => env('MAP_TILE_STYLE_URL', ''),

    // Simulator payload diperbolehkan selama bukan production atau bila diaktifkan eksplisit
    'simulator_enabled' => (bool) env('GPS_SIMULATOR_ENABLED', env('APP_ENV', 'local') !== 'production'),
];
