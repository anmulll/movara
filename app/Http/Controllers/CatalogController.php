<?php

namespace App\Http\Controllers;

use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Identity\Models\Customer;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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

        $reviewStats = DB::table('customer_reviews')
            ->join('rental_transactions', 'rental_transactions.id', '=', 'customer_reviews.rental_id')
            ->where('customer_reviews.status', 'published')
            ->groupBy('rental_transactions.vehicle_id')
            ->selectRaw('rental_transactions.vehicle_id, COUNT(*) as review_count, ROUND(AVG(customer_reviews.rating), 1) as avg_rating')
            ->get()
            ->keyBy('vehicle_id');

        $vehicles = Vehicle::query()
            ->with(['category:id,code,name,base_daily_rate', 'branch:id,code,name'])
            ->whereIn('status', [VehicleStatus::Available, VehicleStatus::Booked, VehicleStatus::Rented])
            ->orderByRaw("CASE status WHEN 'available' THEN 1 WHEN 'booked' THEN 2 ELSE 3 END")
            ->orderBy('brand')
            ->get()
            ->map(function (Vehicle $v) use ($reviewStats) {
                $stat = $reviewStats->get($v->id);

                return [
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
                    'avg_rating' => $stat ? (float) $stat->avg_rating : null,
                    'review_count' => $stat ? (int) $stat->review_count : 0,
                ];
            })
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

        $bookedRanges = Reservation::query()
            ->where('vehicle_id', $vehicle->id)
            ->whereIn('status', [ReservationStatus::Confirmed, ReservationStatus::Booked, ReservationStatus::PendingPayment])
            ->where('end_at', '>=', now()->startOfDay())
            ->where('start_at', '<=', now()->addDays(60)->endOfDay())
            ->where(function ($q) {
                $q->where('status', '!=', ReservationStatus::PendingPayment)
                    ->orWhereNull('hold_expires_at')
                    ->orWhere('hold_expires_at', '>', now());
            })
            ->orderBy('start_at')
            ->get(['start_at', 'end_at', 'status'])
            ->map(fn (Reservation $r) => [
                'start_date' => $r->start_at->toDateString(),
                'end_date' => $r->end_at->toDateString(),
                'status' => $r->status->value,
            ])
            ->all();

        $reviews = DB::table('customer_reviews')
            ->join('rental_transactions', 'rental_transactions.id', '=', 'customer_reviews.rental_id')
            ->join('customers', 'customers.id', '=', 'customer_reviews.customer_id')
            ->join('users', 'users.id', '=', 'customers.user_id')
            ->where('rental_transactions.vehicle_id', $vehicle->id)
            ->where('customer_reviews.status', 'published')
            ->orderByDesc('customer_reviews.created_at')
            ->limit(10)
            ->get([
                'customer_reviews.id',
                'users.name as customer_name',
                'customer_reviews.rating',
                'customer_reviews.review_text',
                'customer_reviews.created_at',
            ])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'customer_name' => (string) $r->customer_name,
                'rating' => (int) $r->rating,
                'review_text' => $r->review_text,
                'created_at' => $r->created_at ? substr((string) $r->created_at, 0, 10) : null,
            ])
            ->all();

        $avgRating = count($reviews) > 0
            ? round(collect($reviews)->avg('rating'), 1)
            : null;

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
                'avg_rating' => $avgRating,
                'review_count' => count($reviews),
            ],
            'bookedRanges' => $bookedRanges,
            'reviews' => $reviews,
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
