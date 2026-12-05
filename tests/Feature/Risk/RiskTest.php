<?php

namespace Tests\Feature\Risk;

use App\Models\User;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Risk\Exceptions\RiskException;
use App\Modules\Risk\Models\RiskRuleSet;
use App\Modules\Risk\Services\RiskEvaluator;
use App\Modules\Risk\Services\RiskReviewService;
use App\Modules\Risk\Services\RiskRuleService;
use App\Shared\Support\Contracts\RiskSignals;
use Database\Seeders\PricingRiskDraftSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class RiskTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private int $customerId;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolePermissionSeeder::class, PricingRiskDraftSeeder::class]);
        $this->customerId = $this->makeVerifiedCustomer()->id;
    }

    private function fakeSignals(array $scores): void
    {
        $this->app->bind(RiskSignals::class, fn () => new class($scores) implements RiskSignals {
            public function __construct(private array $s) {}
            public function normalizedScores(int $customerId, ?int $reservationId = null): array { return $this->s; }
        });
    }

    private function draft(): RiskRuleSet
    {
        return RiskRuleSet::where('code', 'default')->firstOrFail();
    }

    private function singleFactorRules(): RiskRuleSet
    {
        $d = $this->draft();

        return RiskRuleSet::create([
            'code' => 'single', 'version' => 1, 'is_active' => true,
            'factors_json' => [['code' => 'x', 'weight' => 100]],
            'thresholds_json' => $d->thresholds_json,
        ]);
    }

    public function test_threshold_boundaries(): void
    {
        $rules = $this->singleFactorRules();
        $cases = [0 => 'LOW', 30 => 'LOW', 31 => 'MEDIUM', 60 => 'MEDIUM', 61 => 'HIGH', 80 => 'HIGH', 81 => 'CRITICAL', 100 => 'CRITICAL'];

        foreach ($cases as $score => $level) {
            $this->fakeSignals(['x' => $score]);
            $a = app(RiskEvaluator::class)->assess($this->customerId, null, null, $rules);
            $this->assertSame($score, $a->score, "skor $score");
            $this->assertSame($level, $a->risk_level, "level untuk skor $score");
        }
    }

    public function test_actions_and_status_follow_level(): void
    {
        $rules = $this->singleFactorRules();
        $expect = [10 => ['proceed', 'completed'], 45 => ['additional_verification', 'completed'], 70 => ['manual_review', 'pending_review'], 95 => ['transaction_hold', 'pending_review']];

        foreach ($expect as $score => [$action, $status]) {
            $this->fakeSignals(['x' => $score]);
            $a = app(RiskEvaluator::class)->assess($this->customerId, null, null, $rules);
            $this->assertSame($action, $a->action);
            $this->assertSame($status, $a->status);
            $this->assertSame($status === 'pending_review', $a->blocksTransaction());
        }
    }

    public function test_weighted_score_uses_each_factor_weight_and_stores_factors(): void
    {
        $this->fakeSignals(['multiple_rental_pattern' => 100, 'identity_inconsistency' => 0, 'late_return_history' => 100, 'damage_history' => 0, 'suspicious_payment' => 0]);
        $rules = $this->draft();
        $rules->update(['is_active' => true]);

        $a = app(RiskEvaluator::class)->assess($this->customerId);

        $this->assertSame(40, $a->score); // 25% + 15%
        $this->assertCount(5, $a->factors);
        $this->assertEquals(25, $a->factors->firstWhere('factor_code', 'multiple_rental_pattern')->weighted_score);
        $this->assertDatabaseHas('audit_logs', ['action' => 'risk.assess', 'module' => 'risk']);
    }

    public function test_factors_without_data_are_marked_unavailable(): void
    {
        $rules = $this->draft();
        $rules->update(['is_active' => true]);

        $a = app(RiskEvaluator::class)->assess($this->customerId); // placeholder provider: tanpa data

        $this->assertSame(0, $a->score);
        foreach ($a->factors as $f) {
            $this->assertFalse($f->raw_value_json['available']);
        }
    }

    public function test_assessment_requires_active_rule_set(): void
    {
        $this->assertDatabaseHas('risk_rule_sets', ['code' => 'default', 'is_active' => true]);

        RiskRuleSet::query()->update(['is_active' => false]);

        $this->expectException(RiskException::class);
        app(RiskEvaluator::class)->assess(1);
    }

    public function test_rule_set_with_weights_not_summing_to_100_cannot_be_approved(): void
    {
        $bad = RiskRuleSet::create([
            'code' => 'bad98',
            'version' => 1,
            'is_active' => false,
            'factors_json' => [
                ['code' => 'a', 'weight' => 23], ['code' => 'b', 'weight' => 30], ['code' => 'c', 'weight' => 15],
                ['code' => 'd', 'weight' => 15], ['code' => 'e', 'weight' => 15],
            ],
            'thresholds_json' => $this->draft()->thresholds_json,
        ]);
        $approver = User::factory()->create();
        $approver->assignRole(RoleName::Owner->value);

        try {
            app(RiskRuleService::class)->approve($bad, $approver);
            $this->fail('Total bobot 98 seharusnya ditolak');
        } catch (RiskException $e) {
            $this->assertStringContainsString('98', $e->getMessage());
        }
        $this->assertFalse($bad->fresh()->is_active);
    }

    public function test_threshold_gaps_are_rejected_and_valid_draft_is_approved_by_authorized_user_only(): void
    {
        $draft = $this->draft();

        $admin = User::factory()->create();
        $admin->assignRole(RoleName::AdminRental->value);
        try {
            app(RiskRuleService::class)->approve($draft, $admin);
            $this->fail('Tidak berwenang');
        } catch (RiskException) {
        }

        $gap = RiskRuleSet::create(['code' => 'gap', 'version' => 1, 'factors_json' => [['code' => 'x', 'weight' => 100]],
            'thresholds_json' => [['level' => 'LOW', 'min' => 0, 'max' => 30, 'action' => 'proceed'], ['level' => 'HIGH', 'min' => 32, 'max' => 100, 'action' => 'manual_review']]]);
        $approver = User::factory()->create();
        $approver->givePermissionTo('risk.manage-rules');
        try {
            app(RiskRuleService::class)->approve($gap, $approver);
            $this->fail('Celah threshold');
        } catch (RiskException) {
        }

        app(RiskRuleService::class)->approve($draft, $approver);
        $this->assertTrue($draft->fresh()->is_active);
    }

    public function test_manual_review_flow(): void
    {
        $this->fakeSignals(['x' => 90]);
        $a = app(RiskEvaluator::class)->assess($this->customerId, null, null, $this->singleFactorRules());
        $this->assertTrue($a->blocksTransaction());

        $customer = User::factory()->create();
        $customer->assignRole(RoleName::Customer->value);
        try {
            app(RiskReviewService::class)->review($a, $customer, 'approve', 'ok');
            $this->fail('Customer tidak boleh me-review');
        } catch (RiskException) {
        }

        $reviewer = User::factory()->create();
        $reviewer->assignRole(RoleName::ManagerCabang->value);
        $svc = app(RiskReviewService::class);

        try {
            $svc->review($a, $reviewer, 'approve', '  ');
            $this->fail('Alasan wajib');
        } catch (RiskException) {
        }

        $svc->review($a, $reviewer, 'reject', 'Dokumen tidak konsisten');
        $this->assertSame('rejected', $a->fresh()->status);
        $this->assertFalse($a->fresh()->blocksTransaction());
        $this->assertDatabaseHas('risk_reviews', ['risk_assessment_id' => $a->id, 'reviewed_by' => $reviewer->id, 'decision' => 'reject']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'risk.review', 'user_id' => $reviewer->id]);

        $this->expectException(RiskException::class);
        $svc->review($a->fresh(), $reviewer, 'approve', 'sudah diproses');
    }
}