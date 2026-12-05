<?php

namespace Database\Seeders;

use App\Modules\Identity\Models\MembershipLevel;
use Illuminate\Database\Seeder;

class MembershipLevelSeeder extends Seeder
{
    public function run(): void
    {
        $levels = [
            ['code' => 'BRONZE', 'name' => 'Bronze', 'discount_rate' => 0.00],
            ['code' => 'SILVER', 'name' => 'Silver', 'discount_rate' => 5.00],
            ['code' => 'GOLD', 'name' => 'Gold', 'discount_rate' => 10.00],
        ];

        foreach ($levels as $level) {
            MembershipLevel::firstOrCreate(
                ['code' => $level['code']],
                [
                    'name' => $level['name'],
                    'discount_rate' => $level['discount_rate'],
                    'is_active' => true,
                ],
            );
        }
    }
}
