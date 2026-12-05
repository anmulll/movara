<?php

namespace Tests\Feature\Reservation;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Services\AvailabilityService;
use App\Modules\Reservation\Services\CancelReservation;
use App\Modules\Reservation\Services\CreateReservation;
use App\Modules\Reservation\Services\RescheduleReservation;
use App\Shared\Support\Contracts\CustomerEligibility;
use App\Shared\Support\Contracts\VehicleEligibility;
use Carbon\CarbonInterface;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class ReservationTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $branch;

    /** @var array<int, \App\Modules\Identity\Models\Customer> */
    private array $customerMap = [];

    /** @var array<int, \App\Modules\Fleet\Models\Vehicle> */
    private array $vehicleMap = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
    }

    private function book(int $vehicle, string $from, string $to, int $customer = 1, ?int $actor = null): Reservation
    {
        $base = now()->startOfMinute();
        $c = $this->customerMap[$customer] ??= $this->makeVerifiedCustomer();
        $v = $this->vehicleMap[$vehicle] ??= $this->makeOperationalVehicle($this->branch, '500000.00', $vehicle);

        return app(CreateReservation::class)->handle(
            $c->id, $v->id, $this->branch->id, null, $base->copy()->modify($from), $base->copy()->modify($to), $actor
        );
    }

    public function test_booking_is_created_with_unique_code_history_and_audit(): void
    {
        $r = $this->book(10, '+1 day', '+3 days');

        $this->assertStringStartsWith('MVR-', $r->booking_code);
        $this->assertSame(ReservationStatus::PendingPayment, $r->status);
        $this->assertNotNull($r->hold_expires_at);
        $this->assertDatabaseHas('reservation_status_histories', ['reservation_id' => $r->id, 'new_status' => 'pending_payment']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'reservation.create', 'module' => 'reservation', 'record_id' => $r->id]);
    }

    public function test_overlapping_booking_for_same_vehicle_is_rejected(): void
    {
        $this->book(10, '+1 day', '+3 days');

        $this->expectException(ReservationException::class);
        $this->book(10, '+2 days', '+4 days', customer: 2);
    }

    public function test_only_one_of_two_competing_bookings_succeeds(): void
    {
        $ok = 0;
        foreach ([1, 2] as $customer) {
            try {
                $this->book(10, '+1 day', '+3 days', $customer);
                $ok++;
            } catch (ReservationException) {
            }
        }

        $this->assertSame(1, $ok);
        $this->assertSame(1, Reservation::count());
    }

    public function test_adjacent_periods_and_other_vehicles_are_allowed(): void
    {
        $this->book(10, '+1 day', '+3 days');
        $this->book(10, '+3 days', '+5 days', customer: 2); // menempel, tidak bertumpuk
        $this->book(11, '+1 day', '+3 days', customer: 3);  // kendaraan lain

        $this->assertSame(3, Reservation::count());
    }

    public function test_expired_hold_does_not_block_vehicle(): void
    {
        $r = $this->book(10, '+1 day', '+3 days');
        $r->update(['hold_expires_at' => now()->subMinute()]);

        $this->book(10, '+1 day', '+3 days', customer: 2);
        $this->assertSame(2, Reservation::count());
    }

    public function test_invalid_periods_are_rejected(): void
    {
        foreach ([['+3 days', '+1 day'], ['+1 day', '+1 day'], ['-2 days', '+1 day']] as [$from, $to]) {
            try {
                $this->book(10, $from, $to);
                $this->fail("Periode $from - $to seharusnya ditolak");
            } catch (ReservationException $e) {
                $this->assertStringContainsString('tidak valid', $e->getMessage());
            }
        }
        $this->assertSame(0, Reservation::count());
    }

    public function test_unrentable_vehicle_is_not_available(): void
    {
        $this->app->bind(VehicleEligibility::class, fn () => new class implements VehicleEligibility {
            public function isRentable(int $vehicleId, CarbonInterface $start, CarbonInterface $end): bool
            {
                return $vehicleId !== 99; // 99 = maintenance
            }
        });

        $svc = app(AvailabilityService::class);
        $this->assertFalse($svc->isAvailable(99, now()->addDay(), now()->addDays(2)));
        $this->assertSame([10], $svc->filterAvailable([99, 10], now()->addDay(), now()->addDays(2)));

        $this->expectException(ReservationException::class);
        $this->book(99, '+1 day', '+2 days');
    }

    public function test_ineligible_customer_cannot_book(): void
    {
        $this->app->bind(CustomerEligibility::class, fn () => new class implements CustomerEligibility {
            public function isEligible(int $customerId): bool
            {
                return false;
            }
        });

        $this->expectException(ReservationException::class);
        $this->book(10, '+1 day', '+2 days');
    }

    public function test_cancel_frees_vehicle_and_records_history(): void
    {
        $r = $this->book(10, '+1 day', '+3 days');
        app(CancelReservation::class)->handle($r, 'berubah rencana');

        $this->assertSame(ReservationStatus::Cancelled, $r->fresh()->status);
        $this->assertDatabaseHas('reservation_status_histories', ['reservation_id' => $r->id, 'new_status' => 'cancelled']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'reservation.cancel', 'record_id' => $r->id]);

        $this->book(10, '+1 day', '+3 days', customer: 2);
        $this->assertSame(2, Reservation::count());
    }

    public function test_confirmed_reservation_cannot_be_cancelled_by_default_policy(): void
    {
        $r = $this->book(10, '+1 day', '+3 days');
        $r->update(['status' => ReservationStatus::Confirmed]);

        $this->expectException(ReservationException::class);
        app(CancelReservation::class)->handle($r, null);
    }

    public function test_reschedule_checks_availability_and_keeps_history(): void
    {
        $a = $this->book(10, '+1 day', '+3 days');
        $this->book(10, '+5 days', '+7 days', customer: 2);

        $svc = app(RescheduleReservation::class);

        try {
            $svc->request($a, now()->addDays(4), now()->addDays(6), 'geser');
            $this->fail('Seharusnya bentrok dengan booking lain');
        } catch (ReservationException) {
        }

        $change = $svc->request($a, now()->addDays(3), now()->addDays(4), 'geser');
        $this->assertSame('pending', $change->status);

        $svc->decide($change, true, null);
        $this->assertSame('approved', $change->fresh()->status);
        $this->assertTrue($a->fresh()->end_at->isSameDay(now()->addDays(4)));
        $this->assertDatabaseHas('audit_logs', ['action' => 'reservation.reschedule.approve', 'record_id' => $a->id]);

        $this->expectException(ReservationException::class);
        $svc->decide($change, true, null); // sudah diproses
    }

    public function test_policy_customer_sees_only_own_and_branch_scope_applies(): void
    {
        $other = Branch::create(['code' => 'GWA', 'name' => 'Gowa']);

        $c1 = User::factory()->create(); $c1->assignRole(RoleName::Customer->value);
        $c2 = User::factory()->create(); $c2->assignRole(RoleName::Customer->value);
        $r = $this->book(10, '+1 day', '+3 days', 1, $c1->id);

        $this->assertTrue($c1->can('view', $r));
        $this->assertFalse($c2->can('view', $r));   // UAT-09: data customer lain ditolak
        $this->assertTrue($c1->can('cancel', $r));
        $this->assertFalse($c2->can('cancel', $r));

        $admin = User::factory()->create(); $admin->assignRole(RoleName::AdminRental->value);
        $this->assertFalse($admin->can('view', $r));  // belum ditugaskan ke cabang
        $admin->branches()->attach($this->branch->id);
        $this->assertTrue($admin->fresh()->can('view', $r));

        $admin2 = User::factory()->create(); $admin2->assignRole(RoleName::AdminRental->value);
        $admin2->branches()->attach($other->id);
        $this->assertFalse($admin2->can('view', $r));  // cabang lain

        $this->assertSame(1, Reservation::visibleTo($admin)->count());
        $this->assertSame(0, Reservation::visibleTo($admin2)->count());
    }
}