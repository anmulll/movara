<?php

namespace App\Modules\Rental\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Rental\Enums\ChargeType;
use App\Modules\Rental\Enums\DamageSeverity;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Exceptions\RentalException;
use App\Modules\Rental\Http\Requests\CompleteRentalRequest;
use App\Modules\Rental\Http\Requests\PickupRequest;
use App\Modules\Rental\Http\Requests\ReturnRentalRequest;
use App\Modules\Rental\Models\RentalDamageReport;
use App\Modules\Rental\Models\RentalInspection;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Rental\Services\CompleteRental;
use App\Modules\Rental\Services\ReturnRental;
use App\Modules\Rental\Services\StartRental;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Media\Models\MediaAttachment;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RentalController extends Controller
{
    /** Daftar rental (aktif, menunggu inspeksi, selesai) sesuai cabang user. */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', RentalTransaction::class);

        $filters = $request->validate([
            'status' => ['nullable', 'string'],
            'branch_id' => ['nullable', 'integer'],
            'search' => ['nullable', 'string', 'max:50'],
        ]);

        $rentals = RentalTransaction::query()
            ->visibleTo($request->user())
            ->with(['vehicle:id,vehicle_code,plate_number,brand,model', 'branch:id,name', 'reservation:id,booking_code'])
            ->when($filters['status'] ?? null, fn ($q, $v) => $q->where('status', $v))
            ->when($filters['branch_id'] ?? null, fn ($q, $v) => $q->where('branch_id', $v))
            ->when($filters['search'] ?? null, function ($q, $v) {
                $q->where(function ($q) use ($v) {
                    $q->where('rental_code', 'like', "%{$v}%")
                        ->orWhereHas('vehicle', fn ($q) => $q->where('plate_number', 'like', '%'.strtoupper(preg_replace('/\s+/', '', $v)).'%'))
                        ->orWhereHas('reservation', fn ($q) => $q->where('booking_code', 'like', "%{$v}%"));
                });
            })
            ->latest('picked_up_at')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('rentals/index', [
            'rentals' => $rentals,
            'filters' => $filters,
            'statuses' => array_map(fn (RentalStatus $s) => ['value' => $s->value, 'label' => $s->label()], RentalStatus::cases()),
        ]);
    }

    /** Form pickup untuk reservation Confirmed. */
    public function pickupForm(Reservation $reservation): Response
    {
        Gate::authorize('pickup', [RentalTransaction::class, $reservation]);

        return Inertia::render('rentals/pickup', [
            'reservation' => $reservation->only(['id', 'booking_code', 'customer_id', 'start_at', 'end_at', 'status']),
            'vehicle' => Vehicle::withTrashed()->find($reservation->vehicle_id)?->only(['id', 'vehicle_code', 'plate_number', 'brand', 'model', 'odometer_km', 'condition', 'status']),
            'conditions' => $this->conditionOptions(),
        ]);
    }

    public function pickup(PickupRequest $request, Reservation $reservation, StartRental $service): RedirectResponse
    {
        try {
            $rental = $service->handle($reservation, [
                ...$request->safe()->except('photos'),
                'photos' => $request->file('photos', []),
            ], $request->user()->id);
        } catch (RentalException $e) {
            return back()->withErrors(['rental' => $e->getMessage()]);
        }

        $this->saveCustomerSignature($rental, $request->input('customer_signature'));

        return to_route('rentals.show', $rental)->with('success', "Pickup berhasil. Rental {$rental->rental_code} dimulai.");
    }

    public function show(RentalTransaction $rental): Response
    {
        Gate::authorize('view', $rental);

        $rental->load([
            'vehicle', 'branch', 'returnBranch', 'reservation',
            'pickedUpBy:id,name', 'returnedBy:id,name', 'completedBy:id,name',
            'inspections.inspector:id,name', 'inspections.photos',
            'damageReports.photos', 'charges',
        ]);

        return Inertia::render('rentals/show', [
            'rental' => $rental,
            'statusLabel' => $rental->status->label(),
            'totalCharges' => $rental->totalCharges(),
            'distanceKm' => $rental->distanceKm(),
            'isLate' => $rental->isLate(),
            'can' => [
                'return' => Gate::allows('return', $rental),
                'complete' => Gate::allows('complete', $rental),
            ],
        ]);
    }

    public function returnForm(Request $request, RentalTransaction $rental): Response
    {
        Gate::authorize('return', $rental);

        $branchIds = $request->user()->accessibleBranchIds();

        return Inertia::render('rentals/return', [
            'rental' => $rental->load('vehicle:id,vehicle_code,plate_number,brand,model,odometer_km'),
            'isLate' => $rental->isLate(),
            'conditions' => $this->conditionOptions(),
            'severities' => array_map(fn (DamageSeverity $s) => ['value' => $s->value, 'label' => $s->label()], DamageSeverity::cases()),
            'chargeTypes' => array_map(fn (ChargeType $t) => ['value' => $t->value, 'label' => $t->label()], ChargeType::cases()),
            'branches' => Branch::query()
                ->when($branchIds !== null, fn ($q) => $q->whereIn('id', $branchIds))
                ->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function storeReturn(ReturnRentalRequest $request, RentalTransaction $rental, ReturnRental $service): RedirectResponse
    {
        $data = $request->safe()->except(['photos', 'damages']);
        $data['photos'] = $request->file('photos', []);
        $data['damages'] = collect($request->validated('damages', []))
            ->map(fn (array $damage, int $i) => [
                ...collect($damage)->except('photos')->all(),
                'photos' => $request->file("damages.{$i}.photos", []),
            ])->values()->all();

        try {
            $service->handle($rental, $data, $request->user()->id);
        } catch (RentalException $e) {
            return back()->withErrors(['rental' => $e->getMessage()]);
        }

        $this->saveCustomerSignature($rental, $request->input('customer_signature'));

        return to_route('rentals.show', $rental)->with('success', 'Pengembalian kendaraan berhasil dicatat. Lanjutkan penyelesaian rental.');
    }

    public function complete(CompleteRentalRequest $request, RentalTransaction $rental, CompleteRental $service): RedirectResponse
    {
        try {
            $service->handle($rental, $request->user()->id, $request->validated('notes'));
        } catch (RentalException $e) {
            return back()->withErrors(['rental' => $e->getMessage()]);
        }

        return to_route('rentals.show', $rental)->with('success', 'Rental selesai. Kendaraan sudah dilepas.');
    }

    /** Histori penggunaan/rental per kendaraan (PR-004 3.7) untuk Admin & Manager. */
    public function vehicleHistory(Vehicle $vehicle): Response
    {
        Gate::authorize('view', $vehicle);
        Gate::authorize('viewAny', RentalTransaction::class);

        return Inertia::render('rentals/vehicle-history', [
            'vehicle' => $vehicle->only(['id', 'vehicle_code', 'plate_number', 'brand', 'model', 'odometer_km', 'status', 'condition']),
            'rentals' => $vehicle->rentalTransactions()
                ->with(['reservation:id,booking_code', 'charges', 'damageReports'])
                ->paginate(20),
        ]);
    }

    /** Menampilkan foto inspeksi/kerusakan dari disk privat, hanya untuk user yang boleh melihat rental terkait. */
    public function photo(MediaAttachment $media): StreamedResponse
    {
        $owner = $media->owner;
        $rental = match (true) {
            $owner instanceof RentalInspection, $owner instanceof RentalDamageReport => $owner->rentalTransaction,
            default => null,
        };

        abort_if($rental === null, 404);
        Gate::authorize('view', $rental);
        abort_unless(Storage::disk($media->storage_disk)->exists($media->storage_path), 404);

        return Storage::disk($media->storage_disk)->response($media->storage_path, null, [
            'Cache-Control' => 'private, no-store',
        ]);
    }

    /** @return list<array{value: string, label: string}> */
    private function conditionOptions(): array
    {
        return array_map(fn (VehicleCondition $c) => ['value' => $c->value, 'label' => $c->label()], VehicleCondition::cases());
    }

    private function saveCustomerSignature(RentalTransaction $rental, mixed $dataUrl): void
    {
        if (! is_string($dataUrl) || ! str_starts_with($dataUrl, 'data:image/png;base64,')) {
            return;
        }

        $binary = base64_decode(substr($dataUrl, strlen('data:image/png;base64,')), true);
        if ($binary === false || strlen($binary) < 64) {
            return;
        }

        $inspection = $rental->inspections()->latest('id')->first();
        if (! $inspection) {
            return;
        }

        $path = 'inspections/signatures/'.Str::uuid()->toString().'.png';
        Storage::disk('public')->put($path, $binary);
        $inspection->update(['signature_path' => $path]);
    }
}
