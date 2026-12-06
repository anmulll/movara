<?php

namespace App\Modules\Fleet\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Exceptions\FleetException;
use App\Modules\Fleet\Http\Requests\ChangeVehicleStatusRequest;
use App\Modules\Fleet\Http\Requests\StoreVehicleRequest;
use App\Modules\Fleet\Http\Requests\UpdateVehicleRequest;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Fleet\Services\ChangeVehicleStatus;
use App\Modules\Fleet\Services\RegisterVehicle;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class VehicleController extends Controller
{
    /** Daftar kendaraan + filter cabang, kategori, status, kondisi, dan pencarian. */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Vehicle::class);

        $filters = $request->validate([
            'branch_id' => ['nullable', 'integer'],
            'category_id' => ['nullable', 'integer'],
            'status' => ['nullable', 'string'],
            'condition' => ['nullable', 'string'],
            'search' => ['nullable', 'string', 'max:50'],
        ]);

        $vehicles = Vehicle::query()
            ->visibleTo($request->user())
            ->with(['category:id,name', 'branch:id,name'])
            ->when($filters['branch_id'] ?? null, fn ($q, $v) => $q->where('branch_id', $v))
            ->when($filters['category_id'] ?? null, fn ($q, $v) => $q->where('vehicle_category_id', $v))
            ->when($filters['status'] ?? null, fn ($q, $v) => $q->where('status', $v))
            ->when($filters['condition'] ?? null, fn ($q, $v) => $q->where('condition', $v))
            ->when($filters['search'] ?? null, function ($q, $v) {
                $q->where(function ($q) use ($v) {
                    $q->where('plate_number', 'like', '%'.strtoupper(preg_replace('/\s+/', '', $v)).'%')
                        ->orWhere('vehicle_code', 'like', "%{$v}%")
                        ->orWhere('brand', 'like', "%{$v}%")
                        ->orWhere('model', 'like', "%{$v}%");
                });
            })
            ->orderBy('vehicle_code')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('fleet/vehicles/index', [
            'vehicles' => $vehicles,
            'filters' => $filters,
            ...$this->formOptions($request),
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Vehicle::class);

        return Inertia::render('fleet/vehicles/create', $this->formOptions($request));
    }

    public function store(StoreVehicleRequest $request, RegisterVehicle $register): RedirectResponse
    {
        $vehicle = $register->handle($request->validated(), $request->user()->id);

        return to_route('fleet.vehicles.show', $vehicle)->with('success', 'Kendaraan berhasil ditambahkan.');
    }

    /** Detail kendaraan beserta histori status. */
    public function show(Vehicle $vehicle): Response
    {
        Gate::authorize('view', $vehicle);

        $vehicle->load(['category', 'branch', 'statusHistories.changedBy:id,name']);

        $allowedStatuses = array_values(array_map(
            fn (VehicleStatus $s) => ['value' => $s->value, 'label' => $s->label()],
            array_filter(
                [VehicleStatus::Available, VehicleStatus::Maintenance, VehicleStatus::Lost],
                fn (VehicleStatus $s) => Gate::allows('changeStatus', [$vehicle, $s]),
            ),
        ));

        return Inertia::render('fleet/vehicles/show', [
            'vehicle' => $vehicle,
            'effectiveDailyRate' => $vehicle->effectiveDailyRate(),
            'statuses' => $allowedStatuses,
            'can' => [
                'update' => Gate::allows('update', $vehicle),
                'delete' => Gate::allows('delete', $vehicle),
                'change_status' => $allowedStatuses !== [],
            ],
        ]);
    }

    public function edit(Request $request, Vehicle $vehicle): Response
    {
        Gate::authorize('update', $vehicle);

        return Inertia::render('fleet/vehicles/edit', [
            'vehicle' => $vehicle,
            ...$this->formOptions($request),
        ]);
    }

    public function update(UpdateVehicleRequest $request, Vehicle $vehicle, AuditLogger $audit): RedirectResponse
    {
        $vehicle->fill($request->validated());
        $changes = $vehicle->getDirty();
        $original = array_intersect_key($vehicle->getOriginal(), $changes);
        $vehicle->save();

        if ($changes !== []) {
            $audit->record(
                'fleet.vehicle.update', 'fleet', $vehicle,
                old: $original, new: $changes,
                userId: $request->user()->id, branchId: $vehicle->branch_id,
            );
        }

        return to_route('fleet.vehicles.show', $vehicle)->with('success', 'Data kendaraan berhasil diperbarui.');
    }

    /** Soft delete. Kendaraan yang sedang dipesan/disewa tidak boleh dihapus. */
    public function destroy(Request $request, Vehicle $vehicle, AuditLogger $audit): RedirectResponse
    {
        Gate::authorize('delete', $vehicle);

        if (in_array($vehicle->status, [VehicleStatus::Booked, VehicleStatus::Rented], true)) {
            return back()->withErrors(['vehicle' => 'Kendaraan yang sedang dipesan atau disewa tidak dapat dihapus.']);
        }

        $vehicle->delete();

        $audit->record(
            'fleet.vehicle.delete', 'fleet', $vehicle,
            old: $vehicle->only(['vehicle_code', 'plate_number', 'status']),
            userId: $request->user()->id, branchId: $vehicle->branch_id,
        );

        return to_route('fleet.vehicles.index')->with('success', 'Kendaraan berhasil dihapus.');
    }

    public function changeStatus(ChangeVehicleStatusRequest $request, Vehicle $vehicle, ChangeVehicleStatus $service): RedirectResponse
    {
        try {
            $service->handle($vehicle, $request->targetStatus(), $request->validated('reason'), $request->user()->id);
        } catch (FleetException $e) {
            return back()->withErrors(['status' => $e->getMessage()]);
        }

        return back()->with('success', 'Status kendaraan berhasil diubah.');
    }

    /** Pilihan dropdown untuk form & filter. Cabang dibatasi sesuai akses user. */
    private function formOptions(Request $request): array
    {
        $branchIds = $request->user()->accessibleBranchIds();

        return [
            'branches' => Branch::query()
                ->when($branchIds !== null, fn ($q) => $q->whereIn('id', $branchIds))
                ->orderBy('name')->get(['id', 'name']),
            'categories' => VehicleCategory::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'base_daily_rate']),
            'statuses' => array_map(fn (VehicleStatus $s) => ['value' => $s->value, 'label' => $s->label()], VehicleStatus::cases()),
            'conditions' => array_map(fn (VehicleCondition $c) => ['value' => $c->value, 'label' => $c->label()], VehicleCondition::cases()),
        ];
    }
}
