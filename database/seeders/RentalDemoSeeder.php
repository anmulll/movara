<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Models\Customer;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Rental\Services\StartRental;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Database\Seeder;

/**
 * Data contoh Rental (PR-004) untuk lokal/demo. Jalankan setelah DemoSeeder.
 * - DEMO-PICKUP: reservation Confirmed siap di-pickup (MKS-0002).
 * - DEMO-ACTIVE: rental yang sedang berjalan, siap dicatat return (MKS-0001).
 */
class RentalDemoSeeder extends Seeder
{
    public function run(StartRental $startRental): void
    {
        if (app()->isProduction()) {
            return;
        }

        $customer = Customer::query()->whereHas('user', fn ($q) => $q->where('email', 'customer@movara.test'))->first();
        $admin = User::where('email', 'admin@movara.test')->first();

        if (! $customer || ! $admin) {
            $this->command?->warn('Akun demo belum ada. Jalankan DemoSeeder terlebih dahulu.');

            return;
        }

        $ready = $this->reservation('DEMO-PICKUP', 'MKS-0002', $customer, now()->addHour(), now()->addDays(3));
        $active = $this->reservation('DEMO-ACTIVE', 'MKS-0001', $customer, now()->subDay(), now()->addDays(2));

        if ($active && ! RentalTransaction::where('reservation_id', $active->id)->exists()) {
            $vehicle = Vehicle::find($active->vehicle_id);
            $startRental->handle($active, [
                'odometer_km' => $vehicle->odometer_km,
                'condition' => $vehicle->condition,
                'fuel_level_percent' => 100,
                'checklist' => ['ban' => true, 'lampu' => true, 'dokumen' => true],
                'notes' => 'Data demo',
            ], $admin->id);
        }

        $this->command?->info('Reservation siap pickup: '.($ready?->booking_code ?? '-').'. Rental aktif: DEMO-ACTIVE.');
    }

    private function reservation(string $code, string $vehicleCode, Customer $customer, $start, $end): ?Reservation
    {
        $vehicle = Vehicle::where('vehicle_code', $vehicleCode)->first();

        if (! $vehicle) {
            return null;
        }

        return Reservation::firstOrCreate(['booking_code' => $code], [
            'customer_id' => $customer->id,
            'vehicle_id' => $vehicle->id,
            'branch_id' => $vehicle->branch_id,
            'start_at' => $start,
            'end_at' => $end,
            'status' => ReservationStatus::Confirmed,
        ]);
    }
}
