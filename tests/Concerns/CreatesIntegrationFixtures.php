<?php

namespace Tests\Concerns;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;

trait CreatesIntegrationFixtures
{
    protected function makeVerifiedCustomer(?User $user = null): Customer
    {
        $user ??= User::factory()->create();

        return Customer::create([
            'user_id' => $user->id,
            'verification_status' => VerificationStatus::Verified,
            'account_status' => AccountStatus::Active,
        ]);
    }

    protected function makeOperationalVehicle(Branch $branch, string $dailyRate = '500000.00', ?int $id = null): Vehicle
    {
        $category = VehicleCategory::firstOrCreate(
            ['code' => 'CAT-TEST-'.($dailyRate === '0.00' ? 'ZERO' : 'STD')],
            ['name' => 'Test Category', 'base_daily_rate' => $dailyRate, 'is_active' => true]
        );

        $vehicle = Vehicle::factory()->create([
            ...($id !== null ? ['id' => $id] : []),
            'branch_id' => $branch->id,
            'vehicle_category_id' => $category->id,
            'daily_rate' => $dailyRate,
        ]);

        return $vehicle;
    }
}
