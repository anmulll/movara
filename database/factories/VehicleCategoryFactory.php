<?php

namespace Database\Factories;

use App\Modules\Fleet\Models\VehicleCategory;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<VehicleCategory> */
class VehicleCategoryFactory extends Factory
{
    protected $model = VehicleCategory::class;

    public function definition(): array
    {
        return [
            'code' => strtoupper(fake()->unique()->bothify('CAT-###')),
            'name' => fake()->randomElement(['City Car', 'MPV', 'SUV', 'Pickup', 'Minibus']).' '.fake()->unique()->numerify('##'),
            'description' => fake()->optional()->sentence(),
            'base_daily_rate' => fake()->randomElement([250000, 350000, 450000, 600000]),
            'is_active' => true,
        ];
    }

    public function inactive(): static
    {
        return $this->state(['is_active' => false]);
    }
}
