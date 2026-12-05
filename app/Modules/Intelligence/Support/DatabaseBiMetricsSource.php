<?php

namespace App\Modules\Intelligence\Support;

use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Contracts\BiMetricsSource;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/**
 * Sumber metrik BI/DSS nyata dari tabel operasional Fleet, Billing, Customer, dan Maintenance (D-21).
 */
class DatabaseBiMetricsSource implements BiMetricsSource
{
    public function metrics(CarbonInterface $start, CarbonInterface $end, ?array $branchIds = null): array
    {
        $from = $start->copy()->startOfDay();
        $to = $end->copy()->endOfDay();
        $days = max(1, $from->diffInDays($to) + 1);
        $prevFrom = $from->copy()->subDays($days);
        $prevTo = $from->copy()->subSecond();

        $paidInvoices = Invoice::query()
            ->where('status', InvoiceStatus::Paid->value)
            ->when($branchIds !== null, fn ($q) => $q->whereIn('branch_id', $branchIds));

        $revTotal = (float) (clone $paidInvoices)->whereBetween('paid_at', [$from, $to])->sum('total_amount');
        $prevTotal = (float) (clone $paidInvoices)->whereBetween('paid_at', [$prevFrom, $prevTo])->sum('total_amount');

        $revByBranch = (clone $paidInvoices)
            ->whereBetween('paid_at', [$from, $to])
            ->selectRaw('branch_id, SUM(total_amount) as total')
            ->groupBy('branch_id')
            ->pluck('total', 'branch_id')
            ->map(fn ($v) => (float) $v)
            ->all();

        $revByCategory = DB::table('invoices')
            ->join('reservations', 'reservations.id', '=', 'invoices.reservation_id')
            ->join('vehicles', 'vehicles.id', '=', 'reservations.vehicle_id')
            ->join('vehicle_categories', 'vehicle_categories.id', '=', 'vehicles.vehicle_category_id')
            ->where('invoices.status', InvoiceStatus::Paid->value)
            ->whereBetween('invoices.paid_at', [$from, $to])
            ->when($branchIds !== null, fn ($q) => $q->whereIn('invoices.branch_id', $branchIds))
            ->selectRaw('vehicle_categories.name as category, SUM(invoices.total_amount) as total')
            ->groupBy('vehicle_categories.name')
            ->pluck('total', 'category')
            ->map(fn ($v) => (float) $v)
            ->all();

        $fleetQuery = Vehicle::query()->when($branchIds !== null, fn ($q) => $q->whereIn('branch_id', $branchIds));
        $fleetTotal = (clone $fleetQuery)->count();
        $fleetAvailable = (clone $fleetQuery)->where('status', VehicleStatus::Available->value)->count();
        $fleetRented = (clone $fleetQuery)->where('status', VehicleStatus::Rented->value)->count();
        $fleetMaint = (clone $fleetQuery)->where('status', VehicleStatus::Maintenance->value)->count();
        $fleetInactive = (clone $fleetQuery)->where('status', VehicleStatus::Lost->value)->count();

        $custTotal = Customer::query()->count();
        $custActive = Customer::query()->where('account_status', AccountStatus::Active->value)->count();
        $custNew = Customer::query()->whereBetween('created_at', [$from, $to])->count();
        $custRepeat = Reservation::query()
            ->whereNotIn('status', [ReservationStatus::Cancelled->value, ReservationStatus::Expired->value])
            ->when($branchIds !== null, fn ($q) => $q->whereIn('branch_id', $branchIds))
            ->select('customer_id')
            ->groupBy('customer_id')
            ->havingRaw('COUNT(*) >= 2')
            ->get()
            ->count();

        $woQuery = MaintenanceWorkOrder::query()
            ->whereBetween('opened_at', [$from, $to])
            ->when($branchIds !== null, fn ($q) => $q->whereIn('branch_id', $branchIds));
        $woCount = (clone $woQuery)->count();
        $woCost = (float) (clone $woQuery)->sum('total_cost');
        $downtimeMin = (float) (clone $woQuery)->sum('downtime_minutes');

        $highFreqRows = (clone $woQuery)
            ->selectRaw('vehicle_id, COUNT(*) as cnt')
            ->groupBy('vehicle_id')
            ->orderByDesc('cnt')
            ->limit(5)
            ->get();
        $plates = Vehicle::query()->whereIn('id', $highFreqRows->pluck('vehicle_id'))->pluck('plate_number', 'id');
        $highFreq = $highFreqRows->map(fn ($r) => [
            'vehicle_id' => (int) $r->vehicle_id,
            'label' => $plates->get($r->vehicle_id) ?? "Unit #{$r->vehicle_id}",
            'count' => (int) $r->cnt,
        ])->all();

        $branches = Branch::query()
            ->where('is_active', true)
            ->when($branchIds !== null, fn ($q) => $q->whereIn('id', $branchIds))
            ->pluck('id');

        $maintByBranch = (clone $woQuery)
            ->selectRaw('branch_id, SUM(total_cost) as total')
            ->groupBy('branch_id')
            ->pluck('total', 'branch_id');

        $branchBreakdown = $branches->map(function (int $bid) use ($revByBranch, $maintByBranch) {
            $bTotal = Vehicle::query()->where('branch_id', $bid)->count();
            $bRented = Vehicle::query()->where('branch_id', $bid)->where('status', VehicleStatus::Rented->value)->count();

            return [
                'branch_id' => $bid,
                'revenue' => (float) ($revByBranch[$bid] ?? 0.0),
                'utilization_pct' => $bTotal > 0 ? round(($bRented / $bTotal) * 100, 2) : 0.0,
                'maintenance_cost' => (float) ($maintByBranch->get($bid) ?? 0.0),
            ];
        })->all();

        return [
            'data_available' => true,
            'revenue' => [
                'total' => $revTotal,
                'previous_total' => $prevTotal,
                'by_branch' => $revByBranch,
                'by_category' => $revByCategory,
            ],
            'fleet' => [
                'total' => $fleetTotal,
                'available' => $fleetAvailable,
                'rented' => $fleetRented,
                'maintenance' => $fleetMaint,
                'inactive' => $fleetInactive,
            ],
            'customer' => [
                'total' => $custTotal,
                'active' => $custActive,
                'new' => $custNew,
                'repeat' => $custRepeat,
            ],
            'maintenance' => [
                'count' => $woCount,
                'total_cost' => $woCost,
                'downtime_hours' => round($downtimeMin / 60, 2),
                'high_frequency_vehicles' => $highFreq,
            ],
            'branch_breakdown' => $branchBreakdown,
        ];
    }
}
