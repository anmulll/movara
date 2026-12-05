<?php

namespace Tests\Feature\Pricing;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Pricing\Exceptions\PricingException;
use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Pricing\Models\ReservationPriceComponent;
use App\Modules\Pricing\Services\PriceSnapshotService;
use App\Modules\Pricing\Services\PricingCalculator;
use App\Modules\Pricing\Services\PricingRuleService;
use App\Modules\Pricing\Support\PriceInput;
use App\Modules\Reservation\Services\CreateReservation;
use Carbon\Carbon;
use Database\Seeders\PricingRiskDraftSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class PricingTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolePermissionSeeder::class, PricingRiskDraftSeeder::class]);
    }

    private function rules(array $cfg = []): PricingRuleSet
    {
        return PricingRuleSet::create([
            'code' => 'test', 'version' => random_int(2, 99999), 'formula_key' => 'multiplicative_v1',
            'config_json' => array_merge(['demand_multiplier' => '1', 'season_multipliers' => [], 'risk_multiplier_enabled' => false, 'risk_multipliers' => []], $cfg),
        ]);
    }

    private function input(string $base = '500000', int $days = 3, string $discount = '0', array $extra = [], ?string $risk = null, string $from = '2027-06-10 09:00'): PriceInput
    {
        $s = Carbon::parse($from);

        return new PriceInput($base, $s, $s->copy()->addDays($days), $discount, $extra, $risk);
    }

    public function test_full_formula_with_all_components(): void
    {
        $r = app(PricingCalculator::class)->calculate(
            $this->input(discount: '0.10', extra: ['insurance' => '50000']),
            $this->rules(['demand_multiplier' => '1.2'])
        );

        // 500000*3*1.2 = 1.800.000 ; diskon 10% = 180.000 ; + 50.000
        $this->assertSame('1800000.00', $r->subtotal);
        $this->assertSame('1670000.00', $r->total);
        $codes = array_column($r->components, 'code');
        $this->assertContains('membership_discount', $codes);
        $this->assertContains('additional_charge:insurance', $codes);
        $this->assertSame($r->total, array_reduce($r->components, fn ($c, $x) => bcadd($c, $x['amount'], 2), '0.00'));
    }

    public function test_duration_rounds_up_to_whole_days_with_minimum_one(): void
    {
        $calc = app(PricingCalculator::class);
        $s = Carbon::parse('2027-06-10 09:00');

        $this->assertSame(1, $calc->durationDays(new PriceInput('1', $s, $s->copy()->addHours(2))));
        $this->assertSame(1, $calc->durationDays(new PriceInput('1', $s, $s->copy()->addHours(24))));
        $this->assertSame(2, $calc->durationDays(new PriceInput('1', $s, $s->copy()->addHours(25))));
    }

    public function test_total_is_rounded_up_to_whole_rupiah_and_components_still_sum(): void
    {
        $r = app(PricingCalculator::class)->calculate($this->input('100000.10', 1), $this->rules());

        $this->assertSame('100001.00', $r->total);
        $this->assertSame($r->total, array_reduce($r->components, fn ($c, $x) => bcadd($c, $x['amount'], 2), '0.00'));
    }

    public function test_season_multiplier_applies_inside_window_only(): void
    {
        $cfg = ['season_multipliers' => [['from' => '12-20', 'to' => '01-05', 'multiplier' => '1.5']]];

        $in = app(PricingCalculator::class)->calculate($this->input('100000', 1, from: '2027-12-25 09:00'), $this->rules($cfg));
        $out = app(PricingCalculator::class)->calculate($this->input('100000', 1, from: '2027-06-10 09:00'), $this->rules($cfg));

        $this->assertSame('150000.00', $in->total);   // jendela melewati pergantian tahun
        $this->assertSame('100000.00', $out->total);
    }

    public function test_risk_multiplier_is_ignored_unless_enabled(): void
    {
        $cfg = ['risk_multipliers' => ['HIGH' => '1.25']];
        $calc = app(PricingCalculator::class);

        $off = $calc->calculate($this->input('100000', 1, risk: 'HIGH'), $this->rules($cfg));
        $on = $calc->calculate($this->input('100000', 1, risk: 'HIGH'), $this->rules($cfg + ['risk_multiplier_enabled' => true]));

        $this->assertSame('100000.00', $off->total);
        $this->assertSame('125000.00', $on->total);
    }

    public function test_invalid_discount_rate_is_rejected(): void
    {
        $this->expectException(PricingException::class);
        app(PricingCalculator::class)->calculate($this->input(discount: '1.5'), $this->rules());
    }

    public function test_approved_default_rule_set_is_active_and_throws_when_none_active(): void
    {
        $this->assertDatabaseHas('pricing_rule_sets', ['code' => 'default', 'is_active' => true]);

        PricingRuleSet::query()->update(['is_active' => false]);

        $this->expectException(PricingException::class);
        app(PricingRuleService::class)->active();
    }

    public function test_only_authorized_user_can_approve_rule_set(): void
    {
        $draft = $this->rules(['demand_multiplier' => '1.1000']);

        $admin = User::factory()->create();
        $admin->assignRole(RoleName::AdminRental->value);
        try {
            app(PricingRuleService::class)->approve($draft, $admin);
            $this->fail('Admin Rental tidak boleh mengesahkan aturan harga');
        } catch (PricingException) {
        }
        $this->assertFalse($draft->fresh()->is_active);

        $owner = User::factory()->create();
        $owner->assignRole(RoleName::Owner->value);
        app(PricingRuleService::class)->approve($draft, $owner);

        $this->assertTrue($draft->fresh()->is_active);
        $this->assertSame($draft->id, app(PricingRuleService::class)->active()->id);
        $this->assertDatabaseHas('audit_logs', ['action' => 'pricing.rule.approve', 'user_id' => $owner->id]);
    }

    public function test_invalid_config_cannot_be_approved(): void
    {
        $bad = $this->rules(['demand_multiplier' => '0']);
        $approver = User::factory()->create();
        $approver->givePermissionTo('pricing.manage-rules');

        $this->expectException(PricingException::class);
        app(PricingRuleService::class)->approve($bad, $approver);
    }

    public function test_snapshot_is_stored_once_and_unaffected_by_later_rule_changes(): void
    {
        $branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
        $c = $this->makeVerifiedCustomer();
        $v = $this->makeOperationalVehicle($branch, '0.00');
        $res = app(CreateReservation::class)->handle($c->id, $v->id, $branch->id, null, now()->addDay(), now()->addDays(4));
        $rules = $this->rules(['demand_multiplier' => '1.2']);
        $breakdown = app(PricingCalculator::class)->calculate($this->input(), $rules);

        $svc = app(PriceSnapshotService::class);
        $svc->store($res, $breakdown, $rules);

        $before = ReservationPriceComponent::where('reservation_id', $res->id)->orderBy('id')->pluck('amount')->all();
        $this->assertSame($breakdown->total, $res->fresh()->quoted_total);

        $rules->update(['config_json' => [...$rules->config_json, 'demand_multiplier' => '3']]);
        $this->assertSame($before, ReservationPriceComponent::where('reservation_id', $res->id)->orderBy('id')->pluck('amount')->all());

        $this->expectException(PricingException::class);
        $svc->store($res, $breakdown, $rules);
    }
}