<?php

namespace App\Shared\Support\Contracts;

use Carbon\CarbonInterface;

/**
 * Kontrak metrik operasional dari modul Fleet, Rental, Billing, Customer, dan Maintenance.
 * Selama modul rekan belum terintegrasi, gunakan UnintegratedBiMetricsSource (D-21).
 */
interface BiMetricsSource
{
    /**
     * @param  list<int>|null  $branchIds  null = semua cabang
     * @return array{
     *   data_available: bool,
     *   revenue: array{total: float, previous_total: float, by_branch: array<int, float>, by_category: array<string, float>},
     *   fleet: array{total: int, available: int, rented: int, maintenance: int, inactive: int},
     *   customer: array{total: int, active: int, new: int, repeat: int},
     *   maintenance: array{count: int, total_cost: float, downtime_hours: float, high_frequency_vehicles: list<array{vehicle_id: int, label: string, count: int}>},
     *   branch_breakdown: list<array{branch_id: int, revenue: float, utilization_pct: float, maintenance_cost: float}>
     * }
     */
    public function metrics(CarbonInterface $start, CarbonInterface $end, ?array $branchIds = null): array;
}
