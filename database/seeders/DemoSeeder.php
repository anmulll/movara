<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use Illuminate\Database\Seeder;

/** Data demo untuk LOKAL / STAGING saja. Jalankan manual: php artisan db:seed --class=DemoSeeder */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command?->error('DemoSeeder tidak boleh dijalankan di production.');

            return;
        }

        $this->call([
            RolePermissionSeeder::class,
            PricingRiskDraftSeeder::class,
            MembershipLevelSeeder::class,
        ]);

        $mks = Branch::firstOrCreate(['code' => 'MKS'], ['name' => 'Cabang Makassar', 'address' => 'Makassar', 'is_active' => true]);
        Branch::firstOrCreate(['code' => 'GWA'], ['name' => 'Cabang Gowa', 'address' => 'Gowa', 'is_active' => true]);

        $accounts = [
            ['customer@movara.test', 'Demo Customer', RoleName::Customer],
            ['admin@movara.test', 'Demo Admin Rental', RoleName::AdminRental],
            ['manager@movara.test', 'Demo Manager Cabang', RoleName::ManagerCabang],
            ['finance@movara.test', 'Demo Finance', RoleName::FinanceStaff],
            ['teknisi@movara.test', 'Demo Teknisi', RoleName::Teknisi],
            ['owner@movara.test', 'Demo Owner', RoleName::Owner],
            ['sysadmin@movara.test', 'Demo System Admin', RoleName::SystemAdministrator],
        ];

        $customerUser = null;
        foreach ($accounts as [$email, $name, $role]) {
            $user = User::firstOrCreate(['email' => $email], [
                'name' => $name, 'password' => 'password', 'email_verified_at' => now(), 'status' => 'active',
            ]);
            $user->syncRoles([$role->value]);

            if (! in_array($role, [RoleName::Customer, RoleName::Owner, RoleName::SystemAdministrator], true)) {
                $user->branches()->syncWithoutDetaching([$mks->id => ['is_primary' => true]]);
            }

            if ($role === RoleName::Customer) {
                $customerUser = $user;
            }
        }

        if ($customerUser !== null) {
            Customer::updateOrCreate(
                ['user_id' => $customerUser->id],
                [
                    'address' => 'Jl. Perintis Kemerdekaan, Makassar',
                    'verification_status' => VerificationStatus::Verified,
                    'account_status' => AccountStatus::Active,
                ],
            );
        }

        $this->call([
            FleetDemoSeeder::class,
            RentalDemoSeeder::class,
            FullSystemDemoSeeder::class,
        ]);
    }
}
