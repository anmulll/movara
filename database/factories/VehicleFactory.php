<?php

namespace Database\Factories;

use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Vehicle> */
class VehicleFactory extends Factory
{
    protected $model = Vehicle::class;

    public function definition(): array
    {
        return [
            'vehicle_code' => strtoupper(fake()->unique()->bothify('VH-#####')),
            // Format plat valid: mis. DD1234AB
            'plate_number' => strtoupper(fake()->unique()->bothify('DD####??')),
            'vehicle_category_id' => VehicleCategory::factory(),
            // Branch belum punya factory (milik modul lain), jadi dibuat langsung.
            'branch_id' => fn () => Branch::create([
                'code' => strtoupper(fake()->unique()->bothify('BR-###')),
                'name' => 'Cabang '.fake()->city(),
                'is_active' => true,
            ])->id,
            'brand' => fake()->randomElement(['Toyota', 'Honda', 'Daihatsu', 'Suzuki', 'Mitsubishi']),
            'model' => fake()->randomElement(['Avanza', 'Brio', 'Xenia', 'Ertiga', 'Xpander', 'Innova']),
            'year' => fake()->numberBetween(2018, (int) now()->year),
            'type' => 'MPV',
            'transmission' => fake()->randomElement(['manual', 'automatic']),
            'seat_capacity' => fake()->randomElement([5, 7, 8]),
            'color' => fake()->safeColorName(),
            'daily_rate' => null,
            'status' => VehicleStatus::Available,
            'condition' => VehicleCondition::Good,
            'odometer_km' => fake()->numberBetween(1000, 80000),
        ];
    }

    public function forBranch(Branch|int $branch): static
    {
        return $this->state(['branch_id' => $branch instanceof Branch ? $branch->id : $branch]);
    }

    public function status(VehicleStatus $status): static
    {
        return $this->state(['status' => $status]);
    }

    public function maintenance(): static
    {
        return $this->status(VehicleStatus::Maintenance);
    }

    public function lost(): static
    {
        return $this->status(VehicleStatus::Lost);
    }

    public function majorDamage(): static
    {
        return $this->state(['condition' => VehicleCondition::MajorDamage]);
    }
}
