<?php

namespace App\Modules\Reservation\Services;

use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Serialisasi booking per kendaraan (cegah double booking).
 * - Jika tabel vehicles ada: buka DB transaction lalu SELECT ... FOR UPDATE pada baris kendaraan.
 * - Jika belum (menunggu modul Fleet) dan MySQL: advisory lock GET_LOCK di LUAR DB transaction
 *   agar lock baru dilepas setelah COMMIT.
 */
class VehicleLock
{
    public function transaction(int $vehicleId, Closure $callback): mixed
    {
        if (Schema::hasTable('vehicles')) {
            return DB::transaction(function () use ($vehicleId, $callback) {
                DB::table('vehicles')->where('id', $vehicleId)->lockForUpdate()->first();

                return $callback();
            });
        }

        if (DB::getDriverName() !== 'mysql') {
            return DB::transaction($callback);
        }

        $name = "reservation_vehicle_{$vehicleId}";
        $got = (int) DB::selectOne('SELECT GET_LOCK(?, 10) AS l', [$name])->l;
        abort_unless($got === 1, 503, 'Sistem sibuk, coba lagi.');

        try {
            return DB::transaction($callback);
        } finally {
            DB::select('SELECT RELEASE_LOCK(?)', [$name]);
        }
    }
}
