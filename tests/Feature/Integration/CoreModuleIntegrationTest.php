<?php

namespace Tests\Feature\Integration;

use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Services\ChangeVehicleStatus;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\MembershipStatus;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerMembership;
use App\Modules\Identity\Models\MembershipLevel;
use App\Modules\Pricing\Models\ReservationPriceComponent;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Services\CreateReservation;
use App\Modules\Risk\Models\RiskAssessment;
use App\Shared\Support\Contracts\RiskSignals;
use Database\Seeders\PricingRiskDraftSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class CoreModuleIntegrationTest extends TestCase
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

    public function test_unverified_customer_cannot_create_reservation(): void
    {
        $unverified = Customer::create([
            'user_id' => \App\Models\User::factory()->create()->id,
            'verification_status' => VerificationStatus::Pending,
            'account_status' => AccountStatus::Active,
        ]);
        $vehicle = $this->makeOperationalVehicle($this->branch);

        $this->expectException(ReservationException::class);
        app(CreateReservation::class)->handle(
            $unverified->id, $vehicle->id, $this->branch->id, null, now()->addDay(), now()->addDays(2)
        );
    }

    public function test_non_operational_vehicle_cannot_be_booked(): void
    {
        $customer = $this->makeVerifiedCustomer();
        $vehicle = $this->makeOperationalVehicle($this->branch);
        $actor = \App\Models\User::factory()->create();
        app(ChangeVehicleStatus::class)->handle($vehicle, VehicleStatus::Maintenance, 'Servis', $actor->id);

        $this->expectException(ReservationException::class);
        app(CreateReservation::class)->handle(
            $customer->id, $vehicle->id, $this->branch->id, null, now()->addDay(), now()->addDays(2)
        );
    }

    public function test_booking_auto_computes_pricing_with_membership_discount_and_runs_risk(): void
    {
        $customer = $this->makeVerifiedCustomer();
        $level = MembershipLevel::create(['code' => 'GOLD', 'name' => 'Gold', 'discount_rate' => '10.00', 'is_active' => true]);
        CustomerMembership::create([
            'customer_id' => $customer->id,
            'membership_level_id' => $level->id,
            'valid_from' => now()->subDay(),
            'status' => MembershipStatus::Active,
        ]);

        $vehicle = $this->makeOperationalVehicle($this->branch, '500000.00');
        $start = now()->addDay()->startOfHour();
        $end = $start->copy()->addDays(2);

        $reservation = app(CreateReservation::class)->handle(
            $customer->id, $vehicle->id, $this->branch->id, null, $start, $end
        );

        // 500.000 x 2 hari = 1.000.000 - 10% = 900.000
        $this->assertSame('900000.00', $reservation->quoted_total);
        $this->assertGreaterThan(0, ReservationPriceComponent::where('reservation_id', $reservation->id)->count());
        $this->assertDatabaseHas('risk_assessments', ['reservation_id' => $reservation->id, 'customer_id' => $customer->id]);
    }

    public function test_critical_risk_places_reservation_on_hold(): void
    {
        $this->app->bind(RiskSignals::class, fn () => new class implements RiskSignals
        {
            public function normalizedScores(int $customerId, ?int $reservationId = null): array
            {
                return [
                    'multiple_rental_pattern' => 100,
                    'identity_inconsistency' => 100,
                    'late_return_history' => 100,
                    'damage_history' => 100,
                    'suspicious_payment' => 100,
                ];
            }
        });

        $customer = $this->makeVerifiedCustomer();
        $vehicle = $this->makeOperationalVehicle($this->branch, '500000.00');

        $reservation = app(CreateReservation::class)->handle(
            $customer->id, $vehicle->id, $this->branch->id, null, now()->addDay(), now()->addDays(2)
        );

        $this->assertSame(ReservationStatus::OnHold, $reservation->status);
        $this->assertNull($reservation->hold_expires_at);
        $this->assertSame('CRITICAL', RiskAssessment::where('reservation_id', $reservation->id)->value('risk_level'));
    }
}
