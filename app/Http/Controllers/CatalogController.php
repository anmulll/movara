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
                'verification_status' => $customer?->verification_status?->value ?? 'unverified',
                'membership_name' => $customer?->activeMembership?->level?->name ?? 'Reguler',
                'membership_discount' => (float) ($customer?->activeMembership?->level?->discount_rate ?? 0),
            ],
        ]);
    }
}
