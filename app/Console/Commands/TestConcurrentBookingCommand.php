<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Modules\Audit\Models\AuditLog;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Services\CreateReservation;
use App\Modules\Risk\Models\RiskAssessment;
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

        $start = now()->addDays(2)->startOfHour()->format('Y-m-d H:i:s');
        $end = now()->addDays(4)->startOfHour()->format('Y-m-d H:i:s');

        $branch = Branch::firstOrCreate(
            ['code' => 'CONC-TEST'],
            ['name' => 'Cabang Uji Concurrency', 'is_active' => true]
        );
        $category = VehicleCategory::firstOrCreate(
            ['code' => 'CONC-CAT'],
            ['name' => 'Kategori Uji', 'base_daily_rate' => '0.00', 'is_active' => true]
        );
        $vehicle = Vehicle::create([
            'vehicle_code' => 'VH-CONC-1',
            'plate_number' => 'DD9999CC',
            'vehicle_category_id' => $category->id,
            'branch_id' => $branch->id,
            'brand' => 'Test',
            'model' => 'Unit',
            'year' => 2025,
            'type' => 'MPV',
            'transmission' => 'automatic',
            'seat_capacity' => 7,
            'daily_rate' => '0.00',
        ]);
        $vehicleId = $vehicle->id;

        $u1 = User::factory()->create();
        $u2 = User::factory()->create();
        $c1 = Customer::create(['user_id' => $u1->id, 'verification_status' => VerificationStatus::Verified, 'account_status' => AccountStatus::Active]);
        $c2 = Customer::create(['user_id' => $u2->id, 'verification_status' => VerificationStatus::Verified, 'account_status' => AccountStatus::Active]);

        $this->cleanup($vehicleId);

        try {
            $procs = [];
            foreach ([$c1->id, $c2->id] as $customerId) {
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
            $vehicle->forceDelete();
            $c1->delete();
            $c2->delete();
            $u1->delete();
            $u2->delete();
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
            RiskAssessment::query()->whereIn('reservation_id', $ids)->delete();
            AuditLog::query()->where('module', 'reservation')->whereIn('record_id', $ids)->delete();
            Reservation::query()->whereIn('id', $ids)->delete();
        }
    }
}
