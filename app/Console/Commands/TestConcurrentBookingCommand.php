<?php

namespace App\Console\Commands;

use App\Modules\Audit\Models\AuditLog;
use App\Modules\Branches\Models\Branch;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Services\CreateReservation;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Uji concurrency sungguhan pada MySQL (D-15):
 * Menjalankan 2 proses PHP paralel yang mencoba mem-booking kendaraan dan periode yang sama.
 */
class TestConcurrentBookingCommand extends Command
{
    protected $signature = 'movara:test-concurrent-booking
        {--attempt : Mode worker internal untuk satu percobaan booking}
        {--vehicle=999001 : ID kendaraan uji}
        {--branch=0 : ID cabang uji}
        {--customer=1 : ID customer uji}
        {--start= : Waktu mulai (Y-m-d H:i:s)}
        {--end= : Waktu selesai (Y-m-d H:i:s)}';

    protected $description = 'Uji dua request paralel MySQL untuk memastikan tidak terjadi double booking (D-15)';

    public function handle(CreateReservation $creator): int
    {
        if ($this->option('attempt')) {
            return $this->runSingleAttempt($creator);
        }

        if (DB::getDriverName() !== 'mysql') {
            $this->error('Perintah ini membutuhkan koneksi database MySQL (saat ini: '.DB::getDriverName().').');

            return self::FAILURE;
        }

        $vehicleId = (int) $this->option('vehicle');
        $start = now()->addDays(2)->startOfHour()->format('Y-m-d H:i:s');
        $end = now()->addDays(4)->startOfHour()->format('Y-m-d H:i:s');

        $branch = Branch::firstOrCreate(
            ['code' => 'CONC-TEST'],
            ['name' => 'Cabang Uji Concurrency', 'is_active' => true]
        );

        $this->cleanup($vehicleId);

        try {
            $procs = [];
            foreach ([1, 2] as $customerId) {
                $cmd = [
                    PHP_BINARY,
                    base_path('artisan'),
                    'movara:test-concurrent-booking',
                    '--attempt',
                    "--vehicle={$vehicleId}",
                    "--branch={$branch->id}",
                    "--customer={$customerId}",
                    "--start={$start}",
                    "--end={$end}",
                ];

                $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
                $proc = proc_open($cmd, $descriptors, $pipes, base_path());
                if (! is_resource($proc)) {
                    $this->error("Gagal memulai proses pekerja #{$customerId}.");

                    return self::FAILURE;
                }
                fclose($pipes[0]);
                $procs[] = ['id' => $customerId, 'proc' => $proc, 'out' => $pipes[1], 'err' => $pipes[2]];
            }

            $results = [];
            foreach ($procs as $p) {
                $stdout = trim((string) stream_get_contents($p['out']));
                $stderr = trim((string) stream_get_contents($p['err']));
                fclose($p['out']);
                fclose($p['err']);
                $code = proc_close($p['proc']);
                $results[] = ['id' => $p['id'], 'code' => $code, 'stdout' => $stdout, 'stderr' => $stderr];
            }

            foreach ($results as $r) {
                $this->line("[Worker #{$r['id']}] exit={$r['code']} | {$r['stdout']}".($r['stderr'] ? " | err={$r['stderr']}" : ''));
            }

            $successCount = count(array_filter($results, fn ($r) => $r['code'] === self::SUCCESS));
            $dbCount = Reservation::query()->where('vehicle_id', $vehicleId)->count();

            if ($successCount === 1 && $dbCount === 1) {
                $this->info("LULUS: Dari 2 proses paralel MySQL, tepat 1 berhasil dan 1 ditolak (total row=$dbCount).");

                return self::SUCCESS;
            }

            $this->error("GAGAL: successCount=$successCount, dbCount=$dbCount (seharusnya masing-masing 1).");

            return self::FAILURE;
        } finally {
            $this->cleanup($vehicleId);
            if ($branch->code === 'CONC-TEST' && ! Reservation::where('branch_id', $branch->id)->exists()) {
                $branch->delete();
            }
        }
    }

    private function runSingleAttempt(CreateReservation $creator): int
    {
        try {
            $res = $creator->handle(
                customerId: (int) $this->option('customer'),
                vehicleId: (int) $this->option('vehicle'),
                pickupBranchId: (int) $this->option('branch'),
                returnBranchId: null,
                start: Carbon::parse((string) $this->option('start')),
                end: Carbon::parse((string) $this->option('end')),
            );
            $this->line("OK:{$res->booking_code}");

            return self::SUCCESS;
        } catch (ReservationException $e) {
            $this->line("REJECTED:{$e->getMessage()}");

            return self::FAILURE;
        }
    }

    private function cleanup(int $vehicleId): void
    {
        $ids = Reservation::query()->where('vehicle_id', $vehicleId)->pluck('id')->all();
        if ($ids !== []) {
            AuditLog::query()->where('module', 'reservation')->whereIn('record_id', $ids)->delete();
            Reservation::query()->whereIn('id', $ids)->delete();
        }
    }
}
