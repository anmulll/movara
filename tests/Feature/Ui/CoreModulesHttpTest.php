<?php

namespace Tests\Feature\Ui;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Risk\Models\RiskAssessment;
use App\Modules\Risk\Models\RiskRuleSet;
use Database\Seeders\PricingRiskDraftSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class CoreModulesHttpTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $branch;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolePermissionSeeder::class, PricingRiskDraftSeeder::class]);
        $this->branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar', 'is_active' => true]);
    }

    private function userWithRole(RoleName $role, bool $attachBranch = false): User
    {
        $user = User::factory()->create();
        $user->assignRole($role->value);
        if ($attachBranch) {
            $user->branches()->attach($this->branch->id, ['is_primary' => true]);
        }

        return $user;
    }

    public function test_reservation_http_flow_and_authorization(): void
    {
        $customer1 = $this->userWithRole(RoleName::Customer);
        $customer2 = $this->userWithRole(RoleName::Customer);
        $teknisi = $this->userWithRole(RoleName::Teknisi);

        $this->actingAs($teknisi)->get('/reservations')->assertForbidden();

        $c1 = $this->makeVerifiedCustomer($customer1);
        $c2 = $this->makeVerifiedCustomer($customer2);
        $vehicle = $this->makeOperationalVehicle($this->branch);

        $this->actingAs($customer1)->get('/reservations')->assertOk();
        $this->actingAs($customer1)->get('/reservations/create')->assertOk();

        $this->actingAs($customer1)->post('/reservations', [
            'customer_id' => $c1->id,
            'vehicle_id' => $vehicle->id,
            'branch_id' => $this->branch->id,
            'return_branch_id' => $this->branch->id,
            'start_at' => now()->addDay()->format('Y-m-d H:i:s'),
            'end_at' => now()->addDays(3)->format('Y-m-d H:i:s'),
        ])->assertRedirect('/reservations');

        $reservation = Reservation::firstOrFail();

        // Double booking lewat HTTP ditolak dengan validation error
        $this->actingAs($customer2)->post('/reservations', [
            'customer_id' => $c2->id,
            'vehicle_id' => $vehicle->id,
            'branch_id' => $this->branch->id,
            'start_at' => now()->addDays(2)->format('Y-m-d H:i:s'),
            'end_at' => now()->addDays(4)->format('Y-m-d H:i:s'),
        ])->assertSessionHasErrors('booking');

        // Customer lain tidak boleh membatalkan booking customer1
        $this->actingAs($customer2)->post("/reservations/{$reservation->id}/cancel")->assertForbidden();

        // Customer1 bisa membatalkan miliknya
        $this->actingAs($customer1)->post("/reservations/{$reservation->id}/cancel", ['reason' => 'Batal'])->assertRedirect();
        $this->assertSame('cancelled', $reservation->fresh()->status->value);
    }

    public function test_pricing_page_authorization_and_rule_approval(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        $admin = $this->userWithRole(RoleName::AdminRental, true);
        $owner = $this->userWithRole(RoleName::Owner);

        $this->actingAs($customer)->get('/pricing')->assertForbidden();
        $this->actingAs($admin)->get('/pricing?base_price=500000&days=2')->assertOk();

        $this->actingAs($admin)->post('/pricing/rules', ['code' => 'default', 'demand_multiplier' => '1.2'])->assertForbidden();
        $this->actingAs($owner)->post('/pricing/rules', [
            'code' => 'default',
            'demand_multiplier' => '1.2',
            'season_from' => '12-20',
            'season_to' => '01-05',
            'season_multiplier' => '1.3',
        ])->assertRedirect();

        $this->assertDatabaseHas('pricing_rule_sets', ['code' => 'default', 'version' => 2, 'is_active' => false]);

        $draft = PricingRuleSet::create([
            'code' => 'promo',
            'version' => 2,
            'formula_key' => 'multiplicative_v1',
            'config_json' => ['demand_multiplier' => '1.05', 'season_multipliers' => [], 'risk_multiplier_enabled' => false],
            'is_active' => false,
        ]);

        $this->actingAs($admin)->post("/pricing/rules/{$draft->id}/approve")->assertForbidden();
        $this->actingAs($owner)->post("/pricing/rules/{$draft->id}/approve")->assertRedirect();
        $this->assertTrue($draft->fresh()->is_active);
    }

    public function test_risk_index_and_manual_review_authorization(): void
    {
        $customer = $this->userWithRole(RoleName::Customer);
        $manager = $this->userWithRole(RoleName::ManagerCabang, true);
        $ruleSet = RiskRuleSet::firstOrFail();

        $verifiedCustomer = $this->makeVerifiedCustomer($customer);

        $assessment = RiskAssessment::create([
            'customer_id' => $verifiedCustomer->id,
            'risk_rule_set_id' => $ruleSet->id,
            'score' => 85,
            'risk_level' => 'CRITICAL',
            'action' => 'transaction_hold',
            'status' => 'pending_review',
            'assessed_at' => now(),
        ]);

        $this->actingAs($customer)->get('/risk')->assertForbidden();
        $this->actingAs($customer)->post("/risk/{$assessment->id}/review", [
            'decision' => 'approve',
            'reason' => 'Test',
        ])->assertForbidden();

        $this->actingAs($manager)->get('/risk')->assertOk();
        $this->actingAs($manager)->post("/risk/{$assessment->id}/review", [
            'decision' => 'approve',
            'reason' => 'Verifikasi KTP & SIM sesuai',
        ])->assertRedirect();

        $this->assertSame('approved', $assessment->fresh()->status);

        // Simulasi Risk dari UI
        $this->actingAs($customer)->post('/risk/simulate', ['customer_id' => $verifiedCustomer->id])->assertForbidden();
        $this->actingAs($manager)->post('/risk/simulate', [
            'customer_id' => $verifiedCustomer->id,
            'multiple_rental_pattern' => 100,
            'identity_inconsistency' => 100,
            'late_return_history' => 100,
            'damage_history' => 0,
            'suspicious_payment' => 0,
        ])->assertRedirect();

        $this->assertDatabaseHas('risk_assessments', ['customer_id' => $verifiedCustomer->id, 'score' => 70, 'risk_level' => 'HIGH']);
    }

    public function test_rbac_and_audit_pages_are_protected(): void
    {
        $owner = $this->userWithRole(RoleName::Owner);
        $sysadmin = $this->userWithRole(RoleName::SystemAdministrator);
        $target = User::factory()->create();

        // System Administrator bisa kelola RBAC, tapi tidak otomatis akses Audit Log
        $this->actingAs($owner)->get('/admin/rbac')->assertForbidden();
        $this->actingAs($sysadmin)->get('/admin/rbac')->assertOk();
        $this->actingAs($sysadmin)->get('/audit-logs')->assertForbidden();

        $this->actingAs($sysadmin)->post("/admin/rbac/users/{$target->id}", [
            'role' => RoleName::AdminRental->value,
            'branch_ids' => [$this->branch->id],
        ])->assertRedirect();

        $this->assertTrue($target->fresh()->hasRole(RoleName::AdminRental->value));
        $this->assertTrue($target->fresh()->canAccessBranch($this->branch->id));

        // Owner bisa melihat Audit Log
        $this->actingAs($owner)->get('/audit-logs')->assertOk();
        $this->assertDatabaseHas('audit_logs', ['action' => 'rbac.user.update', 'record_id' => $target->id]);
    }
}
