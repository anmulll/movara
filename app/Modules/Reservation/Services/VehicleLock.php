<?php

namespace App\Modules\Reservation\Services;

use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Serialisasi booking per kendaraan (cegah double booking).
 * - Jika tabel vehicles ada: SELECT ... FOR UPDATE pada baris kendaraan (sesuai arsitektur).
 * - Jika belum (menunggu modul Fleet) dan MySQL: advisory lock GET_LOCK per kendaraan.
 * Wajib dipanggil di dalam DB transaction.
 */
class VehicleLock
{
    public function run(int $vehicleId, Closure $callback): mixed
    {
        if (Schema::hasTable('vehicles')) {
            DB::table('vehicles')->where('id', $vehicleId)->lockForUpdate()->first();

            return $callback();
        }

        if (DB::getDriverName() !== 'mysql') {
            return $callback();
        }

        $name = "reservation_vehicle_{$vehicleId}";
        $got = (int) DB::selectOne('SELECT GET_LOCK(?, 10) AS l', [$name])->l;
        abort_unless($got === 1, 503, 'Sistem sibuk, coba lagi.');

        try {
            return $callback();
        } finally {
            DB::select('SELECT RELEASE_LOCK(?)', [$name]);
        }
    }
}
