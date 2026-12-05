<?php

namespace App\Modules\Intelligence\Support;

use App\Shared\Support\Contracts\BiMetricsSource;
use Carbon\CarbonInterface;

/**
 * PLACEHOLDER (D-21): modul Fleet, Rental, Billing, Customer, dan Maintenance belum terintegrasi.
 * Menandai data_available=false agar UI/DSS tidak menyajikan data kosong sebagai kondisi produksi aktual.
 */
class UnintegratedBiMetricsSource implements BiMetricsSource
{
    public function metrics(CarbonInterface $start, CarbonInterface $end, ?array $branchIds = null): array
    {
        return [
            'data_available' => false,
            'revenue' => [
                'total' => 0.0,
                'previous_total' => 0.0,
                'by_branch' => [],
                'by_category' => [],
            ],
            'fleet' => [
                'total' => 0,
                'available' => 0,
                'rented' => 0,
                'maintenance' => 0,
                'inactive' => 0,
            ],
            'customer' => [
                'total' => 0,
                'active' => 0,
                'new' => 0,
                'repeat' => 0,
            ],
            'maintenance' => [
                'count' => 0,
                'total_cost' => 0.0,
                'downtime_hours' => 0.0,
                'high_frequency_vehicles' => [],
            ],
            'branch_breakdown' => [],
        ];
    }
}
