<?php

namespace App\Http\Controllers;

use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Identity\Models\Customer;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CatalogController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = $request->user();
        $customer = Customer::query()
            ->with('activeMembership.level')
            ->where('user_id', $user->id)
            ->first();

        $vehicles = Vehicle::query()
            ->with(['category:id,code,name,base_daily_rate', 'branch:id,code,name'])
            ->whereIn('status', [VehicleStatus::Available, VehicleStatus::Booked, VehicleStatus::Rented])
            ->orderByRaw("CASE status WHEN 'available' THEN 1 WHEN 'booked' THEN 2 ELSE 3 END")
            ->orderBy('brand')
            ->get()
            ->map(fn (Vehicle $v) => [
                'id' => $v->id,
                'vehicle_code' => $v->vehicle_code,
                'plate_number' => $v->plate_number,
                'brand' => $v->brand,
                'model' => $v->model,
                'year' => $v->year,
                'type' => $v->type,
                'transmission' => $v->transmission ?? 'automatic',
                'seat_capacity' => $v->seat_capacity ?? 5,
                'color' => $v->color ?? '-',
                'odometer_km' => $v->odometer_km,
                'status' => $v->status->value,
                'condition' => $v->condition->value,
                'branch_id' => $v->branch_id,
                'branch_name' => $v->branch?->name ?? '-',
                'branch_code' => $v->branch?->code ?? '-',
                'category_id' => $v->vehicle_category_id,
                'category_code' => $v->category?->code ?? 'STD',
                'category_name' => $v->category?->name ?? $v->type,
                'daily_rate' => (float) $v->effectiveDailyRate(),
            ])
            ->all();

        $branches = Branch::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'code', 'name'])
            ->all();

        $categories = VehicleCategory::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'base_daily_rate'])
            ->all();

        return Inertia::render('catalog/index', [
            'vehicles' => $vehicles,
            'branches' => $branches,
            'categories' => $categories,
            'customerContext' => [
                'customer_id' => $customer?->id,
                'verification_status' => $customer?->verification_status?->value ?? 'unverified',
                'membership_name' => $customer?->activeMembership?->level?->name ?? 'Reguler',
                'membership_discount' => (float) ($customer?->activeMembership?->level?->discount_rate ?? 0),
            ],
        ]);
    }

    public function show(Request $request, Vehicle $vehicle): Response
    {
        $user = $request->user();
        $customer = Customer::query()
            ->with('activeMembership.level')
            ->where('user_id', $user->id)
            ->first();

        $vehicle->load(['category:id,code,name,base_daily_rate,description', 'branch:id,code,name,address']);

        $related = Vehicle::query()
            ->with(['category:id,code,name,base_daily_rate', 'branch:id,code,name'])
            ->where('id', '!=', $vehicle->id)
            ->whereIn('status', [VehicleStatus::Available, VehicleStatus::Booked, VehicleStatus::Rented])
            ->orderByRaw('CASE WHEN vehicle_category_id = ? THEN 0 ELSE 1 END', [$vehicle->vehicle_category_id])
            ->orderByRaw("CASE status WHEN 'available' THEN 1 ELSE 2 END")
            ->limit(3)
            ->get()
            ->map(fn (Vehicle $v) => [
                'id' => $v->id,
                'brand' => $v->brand,
                'model' => $v->model,
                'year' => $v->year,
                'transmission' => $v->transmission ?? 'automatic',
                'seat_capacity' => $v->seat_capacity ?? 5,
                'status' => $v->status->value,
                'branch_name' => $v->branch?->name ?? '-',
                'category_code' => $v->category?->code ?? 'STD',
                'category_name' => $v->category?->name ?? $v->type,
                'daily_rate' => (float) $v->effectiveDailyRate(),
            ])
            ->all();

        $branches = Branch::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'code', 'name'])
            ->all();

        return Inertia::render('catalog/show', [
            'vehicle' => [
                'id' => $vehicle->id,
                'vehicle_code' => $vehicle->vehicle_code,
                'plate_number' => $vehicle->plate_number,
                'brand' => $vehicle->brand,
                'model' => $vehicle->model,
                'year' => $vehicle->year,
                'type' => $vehicle->type,
                'transmission' => $vehicle->transmission ?? 'automatic',
                'seat_capacity' => $vehicle->seat_capacity ?? 5,
                'color' => $vehicle->color ?? '-',
                'odometer_km' => $vehicle->odometer_km,
                'status' => $vehicle->status->value,
                'condition' => $vehicle->condition->value,
                'branch_id' => $vehicle->branch_id,
                'branch_name' => $vehicle->branch?->name ?? '-',
                'branch_address' => $vehicle->branch?->address ?? null,
                'category_id' => $vehicle->vehicle_category_id,
                'category_code' => $vehicle->category?->code ?? 'STD',
                'category_name' => $vehicle->category?->name ?? $vehicle->type,
                'category_description' => $vehicle->category?->description ?? null,
                'daily_rate' => (float) $vehicle->effectiveDailyRate(),
            ],
            'relatedVehicles' => $related,
            'branches' => $branches,
            'customerContext' => [
                'customer_id' => $customer?->id,
                'verification_status' => $customer?->verification_status?->value ?? 'unverified',
                'membership_name' => $customer?->activeMembership?->level?->name ?? 'Reguler',
                'membership_discount' => (float) ($customer?->activeMembership?->level?->discount_rate ?? 0),
            ],
        ]);
    }
}
