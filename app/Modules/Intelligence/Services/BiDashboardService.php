<?php

namespace App\Modules\Intelligence\Services;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Contracts\BiMetricsSource;
use Carbon\CarbonInterface;

/**
 * PR-011 Business Intelligence.
 * Formula KPI mengikuti usulan D-20 (status OPEN sampai disahkan Owner/Finance).
 */
class BiDashboardService
{
    public function __construct(private BiMetricsSource $source) {}

    /**
     * @return array{
     *   scope: string,
     *   data_available: bool,
     *   period: array{start: string, end: string},
     *   reservations: array{total: int, confirmed: int, cancelled: int, completion_rate_pct: float, quoted_total: float},
     *   revenue: array|null,
     *   fleet: array|null,
     *   customer: array|null,
     *   maintenance: array|null,
     * }
     */
    public function build(User $user, CarbonInterface $start, CarbonInterface $end, ?int $branchId = null): array
    {
        $scope = $this->resolveScope($user);
        $branchIds = $this->resolveBranchIds($user, $branchId);

        $resQuery = Reservation::query()
            ->whereBetween('start_at', [$start->copy()->startOfDay(), $end->copy()->endOfDay()]);

        if ($branchIds !== null) {
            $resQuery->whereIn('branch_id', $branchIds);
        }

        $totalRes = (clone $resQuery)->count();
        $confirmedRes = (clone $resQuery)->where('status', ReservationStatus::Confirmed->value)->count();
        $cancelledRes = (clone $resQuery)->where('status', ReservationStatus::Cancelled->value)->count();
        $quotedSum = (float) (clone $resQuery)->sum('quoted_total');

        $raw = $this->source->metrics($start, $end, $branchIds);
        $branches = Branch::query()->pluck('name', 'id');

        $revenue = null;
        if (in_array($scope, ['full', 'financial'], true)) {
            $revTotal = (float) $raw['revenue']['total'];
            $prevTotal = (float) $raw['revenue']['previous_total'];
            $growth = $prevTotal > 0 ? round((($revTotal - $prevTotal) / $prevTotal) * 100, 2) : null;

            $byBranch = [];
            foreach ($raw['revenue']['by_branch'] as $bid => $val) {
                $byBranch[] = [
                    'branch_id' => (int) $bid,
                    'branch_name' => $branches->get($bid) ?? "Cabang #{$bid}",
                    'amount' => (float) $val,
                ];
            }

            $revenue = [
                'total' => $revTotal,
                'previous_total' => $prevTotal,
                'growth_pct' => $growth,
                'by_branch' => $byBranch,
                'by_category' => $raw['revenue']['by_category'],
            ];
        }

        $fleet = null;
        if (in_array($scope, ['full', 'limited'], true)) {
            $f = $raw['fleet'];
            $util = $f['total'] > 0 ? round(($f['rented'] / $f['total']) * 100, 2) : 0.0;
            $fleet = [...$f, 'utilization_rate_pct' => $util];
        }

        $customer = null;
        if (in_array($scope, ['full', 'limited'], true)) {
            $c = $raw['customer'];
            $retention = $c['total'] > 0 ? round(($c['repeat'] / $c['total']) * 100, 2) : 0.0;
            $customer = [...$c, 'retention_rate_pct' => $retention];
        }

        $maintenance = null;
        if ($scope === 'full') {
            $m = $raw['maintenance'];
            $revTotal = (float) $raw['revenue']['total'];
            $costRatio = $revTotal > 0 ? round(($m['total_cost'] / $revTotal) * 100, 2) : null;
            $maintenance = [...$m, 'cost_ratio_pct' => $costRatio];
        }

        return [
            'scope' => $scope,
            'data_available' => (bool) $raw['data_available'],
            'period' => ['start' => $start->toDateString(), 'end' => $end->toDateString()],
            'reservations' => [
                'total' => $totalRes,
                'confirmed' => $confirmedRes,
                'cancelled' => $cancelledRes,
                'completion_rate_pct' => $totalRes > 0 ? round(($confirmedRes / $totalRes) * 100, 2) : 0.0,
                'quoted_total' => $quotedSum,
            ],
            'revenue' => $revenue,
            'fleet' => $fleet,
            'customer' => $customer,
            'maintenance' => $maintenance,
        ];
    }

    public function resolveScope(User $user): string
    {
        if ($user->can('bi.view-full')) {
            return 'full';
        }
        if ($user->can('bi.view-financial')) {
            return 'financial';
        }
        if ($user->can('bi.view-limited')) {
            return 'limited';
        }

        abort(403, 'Anda tidak memiliki akses ke Business Intelligence.');
    }

    /** @return list<int>|null */
    private function resolveBranchIds(User $user, ?int $branchId): ?array
    {
        $allowed = $user->accessibleBranchIds(); // null = Owner (semua cabang)

        if ($branchId !== null) {
            if ($allowed !== null && ! in_array($branchId, $allowed, true)) {
                abort(403, 'Anda tidak memiliki akses ke cabang yang dipilih.');
            }

            return [$branchId];
        }

        return $allowed;
    }
}
