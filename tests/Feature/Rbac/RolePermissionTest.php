<?php

namespace Tests\Feature\Rbac;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RolePermissionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    private function userWithRole(RoleName $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role->value);

        return $user;
    }

    public function test_all_seven_roles_are_seeded(): void
    {
        foreach (RoleName::cases() as $role) {
            $this->assertDatabaseHas('roles', ['name' => $role->value]);
        }
    }

    public function test_customer_cannot_manage_reservations_of_others_or_view_bi(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);

        $this->assertTrue($customer->can('reservation.create'));
        $this->assertFalse($customer->can('reservation.view'));
        $this->assertFalse($customer->can('bi.view-full'));
        $this->assertFalse($customer->can('audit.view'));
    }

    public function test_finance_only_sees_financial_bi(): void
    {
        $finance = $this->userWithRole(RoleName::FinanceStaff);

        $this->assertTrue($finance->can('bi.view-financial'));
        $this->assertFalse($finance->can('bi.view-full'));
        $this->assertFalse($finance->can('reservation.create'));
    }

    public function test_system_admin_has_no_business_data_access(): void
    {
        $admin = $this->userWithRole(RoleName::SystemAdministrator);

        $this->assertTrue($admin->can('rbac.manage'));
        $this->assertFalse($admin->can('reservation.view'));
        $this->assertFalse($admin->can('bi.view-full'));
    }

    public function test_rule_management_permissions_are_granted_only_to_owner_and_manager(): void
    {
        foreach ([RoleName::Owner, RoleName::ManagerCabang] as $role) {
            $user = $this->userWithRole($role);
            $this->assertTrue($user->can('pricing.manage-rules'));
            $this->assertTrue($user->can('risk.manage-rules'));
        }

        foreach ([RoleName::Customer, RoleName::AdminRental, RoleName::FinanceStaff, RoleName::Teknisi, RoleName::SystemAdministrator] as $role) {
            $user = $this->userWithRole($role);
            $this->assertFalse($user->can('pricing.manage-rules'));
            $this->assertFalse($user->can('risk.manage-rules'));
        }
    }

    public function test_branch_scope_limits_non_owner_users(): void
    {
        $a = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
        $b = Branch::create(['code' => 'GWA', 'name' => 'Gowa']);

        $admin = $this->userWithRole(RoleName::AdminRental);
        $admin->branches()->attach($a->id, ['is_primary' => true]);

        $this->assertTrue($admin->canAccessBranch($a->id));
        $this->assertFalse($admin->canAccessBranch($b->id));

        $owner = $this->userWithRole(RoleName::Owner);
        $this->assertNull($owner->accessibleBranchIds());
        $this->assertTrue($owner->canAccessBranch($b->id));
    }

    public function test_user_without_branch_assignment_has_no_branch_access(): void
    {
        $branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
        $manager = $this->userWithRole(RoleName::ManagerCabang);

        $this->assertSame([], $manager->accessibleBranchIds());
        $this->assertFalse($manager->canAccessBranch($branch->id));
    }
}