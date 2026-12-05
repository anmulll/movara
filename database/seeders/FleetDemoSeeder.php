<?php

namespace Database\Seeders;

use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Fleet\Services\ChangeVehicleStatus;
use App\Modules\Fleet\Services\RegisterVehicle;
use Illuminate\Database\Seeder;

/** Data contoh armada untuk lokal/demo. Aman dijalankan berulang. */
class FleetDemoSeeder extends Seeder
{
    public function run(RegisterVehicle $register, ChangeVehicleStatus $changeStatus): void
    {
        if (app()->isProduction()) {
            return;
        }

        $categories = collect([
            ['code' => 'CITY', 'name' => 'City Car', 'base_daily_rate' => 250000],
            ['code' => 'MPV', 'name' => 'MPV', 'base_daily_rate' => 350000],
            ['code' => 'SUV', 'name' => 'SUV', 'base_daily_rate' => 550000],
        ])->mapWithKeys(fn ($c) => [$c['code'] => VehicleCategory::firstOrCreate(['code' => $c['code']], $c)]);

        $mks = Branch::where('code', 'MKS')->first();
        $gwa = Branch::where('code', 'GWA')->first();

        if (! $mks || ! $gwa) {
            $this->command?->warn('Cabang MKS/GWA belum ada. Jalankan DemoSeeder terlebih dahulu.');

            return;
        }

        // [kode, plat, kategori, cabang, merek, model, tahun, km, status akhir, kondisi]
        $vehicles = [
            ['MKS-0001', 'DD1234AB', 'MPV', $mks, 'Toyota', 'Avanza', 2023, 15200, VehicleStatus::Available, VehicleCondition::Good],
            ['MKS-0002', 'DD5678CD', 'SUV', $mks, 'Toyota', 'Fortuner', 2022, 40150, VehicleStatus::Available, VehicleCondition::Good],
            ['MKS-0003', 'DD1111EE', 'CITY', $mks, 'Honda', 'Brio', 2024, 5300, VehicleStatus::Maintenance, VehicleCondition::Good],
            ['MKS-0004', 'DD2222FG', 'MPV', $mks, 'Mitsubishi', 'Xpander', 2021, 61000, VehicleStatus::Available, VehicleCondition::MinorDamage],
            ['GWA-0001', 'DD3333HI', 'MPV', $gwa, 'Daihatsu', 'Xenia', 2022, 28400, VehicleStatus::Available, VehicleCondition::Good],
            ['GWA-0002', 'DD4444JK', 'CITY', $gwa, 'Suzuki', 'Ignis', 2020, 72000, VehicleStatus::Lost, VehicleCondition::Good],
        ];

        foreach ($vehicles as [$code, $plate, $cat, $branch, $brand, $model, $year, $km, $status, $condition]) {
            if (Vehicle::withTrashed()->where('vehicle_code', $code)->exists()) {
                continue;
            }

            $vehicle = $register->handle([
                'vehicle_code' => $code, 'plate_number' => $plate,
                'vehicle_category_id' => $categories[$cat]->id, 'branch_id' => $branch->id,
                'brand' => $brand, 'model' => $model, 'year' => $year, 'type' => $categories[$cat]->name,
                'odometer_km' => $km, 'condition' => $condition,
            ]);

            if ($status !== VehicleStatus::Available) {
                $changeStatus->handle($vehicle, $status, 'Data demo');
            }
        }
    }
}
