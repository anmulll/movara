<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_authenticated_users_can_visit_the_dashboard(): void
    {
        $this->actingAs($user = User::factory()->create());

        $this->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('roleView', 'default')
            );
    }

    public function test_each_role_receives_its_dedicated_dashboard_view(): void
    {
        $this->seed(RolePermissionSeeder::class);
        $branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar', 'is_active' => true]);

        $cases = [
            [RoleName::Customer->value, 'customer'],
            [RoleName::AdminRental->value, 'admin_rental'],
            [RoleName::FinanceStaff->value, 'finance'],
            [RoleName::Teknisi->value, 'teknisi'],
            [RoleName::ManagerCabang->value, 'executive'],
            [RoleName::Owner->value, 'executive'],
            [RoleName::SystemAdministrator->value, 'sysadmin'],
        ];

        foreach ($cases as [$role, $expectedView]) {
            $user = User::factory()->create(['status' => 'active']);
            $user->assignRole($role);
            if (! in_array($role, [RoleName::Customer->value, RoleName::Owner->value, RoleName::SystemAdministrator->value], true)) {
                $user->branches()->attach($branch->id, ['is_primary' => true]);
            }

            $this->actingAs($user)
                ->get('/dashboard')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('dashboard')
                    ->where('roleView', $expectedView)
                );
        }
    }
}
