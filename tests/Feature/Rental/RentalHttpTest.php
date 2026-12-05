<?php

namespace Tests\Feature\Rental;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

/** PR-004 lewat HTTP: confirmed reservation -> pickup -> return -> completed, plus validasi & hak akses. */
class RentalHttpTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $mks;

    private Branch $gwa;

    private User $admin;

    private Vehicle $vehicle;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
        $this->seed(RolePermissionSeeder::class);

        $this->mks = Branch::create(['code' => 'MKS', 'name' => 'Makassar']);
        $this->gwa = Branch::create(['code' => 'GWA', 'name' => 'Gowa']);
        $this->admin = $this->userWithRole(RoleName::AdminRental, $this->mks);
        $this->vehicle = Vehicle::factory()->forBranch($this->mks)->create(['odometer_km' => 5000]);
    }

    private function userWithRole(RoleName $role, ?Branch $branch = null): User
    {
        $user = User::factory()->create();
        $user->assignRole($role->value);
        if ($branch) {
            $user->branches()->attach($branch->id, ['is_primary' => true]);
        }

        return $user;
    }

    private function reservation(ReservationStatus $status = ReservationStatus::Confirmed): Reservation
    {
        return Reservation::create([
            'booking_code' => 'BK-'.uniqid(), 'customer_id' => $this->makeVerifiedCustomer()->id, 'vehicle_id' => $this->vehicle->id,
            'branch_id' => $this->mks->id, 'start_at' => now()->subHour(), 'end_at' => now()->addDays(2), 'status' => $status,
        ]);
    }

    private function photo(string $name = 'foto.jpg'): UploadedFile
    {
        return UploadedFile::fake()->create($name, 200, 'image/jpeg');
    }

    private function pickupPayload(array $override = []): array
    {
        return ['odometer_km' => 5000, 'condition' => 'good', 'fuel_level_percent' => 100, 'checklist' => ['ban' => true], 'photos' => [$this->photo()], ...$override];
    }

    public function test_full_http_flow_from_confirmed_reservation_to_completed(): void
    {
        $reservation = $this->reservation();

        $this->actingAs($this->admin)->get(route('rentals.pickup.create', $reservation))->assertOk();

        $this->actingAs($this->admin)->post(route('rentals.pickup.store', $reservation), $this->pickupPayload())
            ->assertSessionHasNoErrors()->assertRedirect();

        $rental = RentalTransaction::firstOrFail();
        $this->assertSame(RentalStatus::Active, $rental->status);
        $this->assertSame(VehicleStatus::Rented, $this->vehicle->fresh()->status);

        $this->actingAs($this->admin)->get(route('rentals.show', $rental))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('can.return', true)->where('can.complete', false));

        $this->actingAs($this->admin)->post(route('rentals.return.store', $rental), [
            'odometer_km' => 5400, 'condition' => 'good', 'fuel_level_percent' => 40,
            'photos' => [$this->photo('kembali.jpg')],
            'damages' => [['severity' => 'minor', 'part' => 'pintu', 'description' => 'Baret halus', 'estimated_cost' => 200000, 'charge' => true, 'photos' => [$this->photo('baret.jpg')]]],
            'charges' => [['type' => 'fuel', 'description' => 'BBM kurang 60%', 'amount' => 150000]],
        ])->assertSessionHasNoErrors()->assertRedirect(route('rentals.show', $rental));

        $rental->refresh();
        $this->assertSame(RentalStatus::Returned, $rental->status);
        $this->assertSame('350000.00', $rental->totalCharges());
        $this->assertSame(1, $rental->damageReports()->first()->photos()->count());

        $this->actingAs($this->admin)->post(route('rentals.complete', $rental))->assertSessionHasNoErrors();

        $this->assertSame(RentalStatus::Completed, $rental->fresh()->status);
        $this->assertSame(VehicleStatus::Available, $this->vehicle->fresh()->status);

        // Foto bisa dibuka oleh user yang berhak.
        $media = $rental->pickupInspection->photos()->first();
        $this->actingAs($this->admin)->get(route('rentals.photo', $media))->assertOk();

        // Histori rental per kendaraan.
        $this->actingAs($this->admin)->get(route('fleet.vehicles.rentals', $this->vehicle))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('rentals.data', 1));
    }

    public function test_pickup_validation_requires_photo_and_valid_values(): void
    {
        $reservation = $this->reservation();

        $this->actingAs($this->admin)->post(route('rentals.pickup.store', $reservation), $this->pickupPayload([
            'photos' => [], 'condition' => 'rusak', 'fuel_level_percent' => 150, 'odometer_km' => -1,
        ]))->assertSessionHasErrors(['photos', 'condition', 'fuel_level_percent', 'odometer_km']);

        $this->assertSame(0, RentalTransaction::count());
    }

    public function test_business_errors_are_returned_as_readable_messages(): void
    {
        $reservation = $this->reservation(ReservationStatus::PendingPayment);

        $this->actingAs($this->admin)->from(route('rentals.pickup.create', $reservation))
            ->post(route('rentals.pickup.store', $reservation), $this->pickupPayload())
            ->assertRedirect(route('rentals.pickup.create', $reservation))
            ->assertSessionHasErrors('rental');

        $this->assertSame(0, RentalTransaction::count());
    }

    public function test_return_validation_rejects_lower_odometer_and_incomplete_charges(): void
    {
        $this->actingAs($this->admin)->post(route('rentals.pickup.store', $this->reservation()), $this->pickupPayload());
        $rental = RentalTransaction::firstOrFail();

        $this->actingAs($this->admin)->post(route('rentals.return.store', $rental), [
            'odometer_km' => 4999, 'condition' => 'good', 'photos' => [$this->photo()],
            'charges' => [['type' => 'late_return', 'amount' => 0]],
            'damages' => [['severity' => 'parah']],
        ])->assertSessionHasErrors(['odometer_km', 'charges.0.description', 'charges.0.amount', 'damages.0.severity', 'damages.0.description']);

        $this->assertSame(RentalStatus::Active, $rental->fresh()->status);
    }

    public function test_unauthorized_roles_and_other_branches_are_forbidden(): void
    {
        $reservation = $this->reservation();
        $adminGwa = $this->userWithRole(RoleName::AdminRental, $this->gwa);
        $finance = $this->userWithRole(RoleName::FinanceStaff, $this->mks);
        $customer = $this->userWithRole(RoleName::Customer);

        $this->actingAs($adminGwa)->post(route('rentals.pickup.store', $reservation), $this->pickupPayload())->assertForbidden();
        $this->actingAs($finance)->post(route('rentals.pickup.store', $reservation), $this->pickupPayload())->assertForbidden();
        $this->actingAs($customer)->get(route('rentals.index'))->assertForbidden();

        $this->actingAs($this->admin)->post(route('rentals.pickup.store', $reservation), $this->pickupPayload());
        $rental = RentalTransaction::firstOrFail();

        $this->actingAs($adminGwa)->get(route('rentals.show', $rental))->assertForbidden();
        $this->actingAs($finance)->get(route('rentals.show', $rental))->assertOk();
        $this->actingAs($finance)->post(route('rentals.return.store', $rental), ['odometer_km' => 6000, 'condition' => 'good', 'photos' => [$this->photo()]])->assertForbidden();
        $this->actingAs($this->admin)->post(route('rentals.complete', $rental))->assertForbidden();

        $this->actingAs($adminGwa)->get(route('rentals.photo', $rental->pickupInspection->photos()->first()))->assertForbidden();
    }

    public function test_index_is_branch_scoped_and_guest_is_redirected(): void
    {
        $this->get(route('rentals.index'))->assertRedirect(route('login'));

        $this->actingAs($this->admin)->post(route('rentals.pickup.store', $this->reservation()), $this->pickupPayload());

        $this->actingAs($this->admin)->get(route('rentals.index'))
            ->assertOk()->assertInertia(fn (Assert $page) => $page->has('rentals.data', 1));

        $this->actingAs($this->userWithRole(RoleName::AdminRental, $this->gwa))->get(route('rentals.index'))
            ->assertOk()->assertInertia(fn (Assert $page) => $page->has('rentals.data', 0));

        $this->actingAs($this->userWithRole(RoleName::Owner))->get(route('rentals.index'))
            ->assertOk()->assertInertia(fn (Assert $page) => $page->has('rentals.data', 1));
    }
}
