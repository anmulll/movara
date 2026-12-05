<?php

namespace App\Modules\Intelligence\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Branches\Models\Branch;
use App\Modules\Intelligence\Models\DssAnalysisRun;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Contracts\BiMetricsSource;
use Carbon\CarbonInterface;
use InvalidArgumentException;

/**
 * PR-012 Decision Support System (Vehicle Acquisition, Fleet Retirement, Branch Performance).
 * UC-016: jika data operasional tidak cukup, tandai sufficient_data=false dan jangan buat rekomendasi pasti.
 */
class DssAnalyzerService
{
    public const TYPES = ['vehicle_acquisition', 'fleet_retirement', 'branch_performance'];

    public function __construct(
        private BiMetricsSource $source,
        private AuditLogger $audit,
    ) {}

    public function run(User $user, string $type, CarbonInterface $start, CarbonInterface $end, ?int $branchId = null): DssAnalysisRun
    {
        abort_unless($user->can('dss.view'), 403, 'Anda tidak memiliki akses ke Decision Support System.');

        if (! in_array($type, self::TYPES, true)) {
            throw new InvalidArgumentException("Jenis analisis DSS '$type' tidak dikenali.");
        }

        $allowed = $user->accessibleBranchIds();
        if ($branchId !== null && $allowed !== null && ! in_array($branchId, $allowed, true)) {
            abort(403, 'Anda tidak memiliki akses ke cabang yang dipilih.');
        }
        $branchIds = $branchId !== null ? [$branchId] : $allowed;

        $metrics = $this->source->metrics($start, $end, $branchIds);
        $reservationCount = Reservation::query()
            ->whereBetween('start_at', [$start->copy()->startOfDay(), $end->copy()->endOfDay()])
            ->when($branchIds !== null, fn ($q) => $q->whereIn('branch_id', $branchIds))
            ->count();

        $result = match ($type) {
            'vehicle_acquisition' => $this->analyzeAcquisition($metrics, $reservationCount),
            'fleet_retirement' => $this->analyzeRetirement($metrics),
            'branch_performance' => $this->analyzeBranches($metrics, $start, $end, $branchIds),
        };

        $run = DssAnalysisRun::create([
            'analysis_type' => $type,
            'period_start' => $start->toDateString(),
            'period_end' => $end->toDateString(),
            'filters_json' => ['branch_id' => $branchId, 'branch_ids' => $branchIds],
            'result_json' => $result,
            'generated_by' => $user->id,
            'generated_at' => now(),
        ]);

        $this->audit->record(
            'dss.analyze',
            'intelligence',
            $run,
            new: ['analysis_type' => $type, 'sufficient_data' => $result['sufficient_data']],
            userId: $user->id,
            branchId: $branchId,
        );

        return $run;
    }

    private function analyzeAcquisition(array $metrics, int $reservationCount): array
    {
        if (! $metrics['data_available'] || $metrics['fleet']['total'] === 0) {
            return [
                'sufficient_data' => false,
                'summary' => 'Data armada/transaksi operasional belum tersedia atau belum cukup untuk rekomendasi akuisisi unit.',
                'indicators' => ['reservation_count' => $reservationCount, 'utilization_rate_pct' => null],
                'recommendations' => [],
            ];
        }

        $util = round(($metrics['fleet']['rented'] / $metrics['fleet']['total']) * 100, 2);
        $recs = [];
        if ($util >= 75.0) {
            $recs[] = [
                'priority' => 'HIGH',
                'message' => "Utilisasi armada mencapai {$util}% (>= 75%). Pertimbangkan penambahan unit pada kategori permintaan tinggi.",
            ];
        } else {
            $recs[] = [
                'priority' => 'LOW',
                'message' => "Utilisasi armada {$util}% masih di bawah ambang 75%. Penambahan unit belum mendesak.",
            ];
        }

        return [
            'sufficient_data' => true,
            'summary' => 'Analisis kebutuhan akuisisi kendaraan berdasarkan utilisasi, booking, dan pendapatan.',
            'indicators' => [
                'utilization_rate_pct' => $util,
                'reservation_count' => $reservationCount,
                'revenue_total' => $metrics['revenue']['total'],
            ],
            'recommendations' => $recs,
        ];
    }

    private function analyzeRetirement(array $metrics): array
    {
        if (! $metrics['data_available'] || $metrics['fleet']['total'] === 0) {
            return [
                'sufficient_data' => false,
                'summary' => 'Data histori maintenance, downtime, dan utilisasi belum tersedia untuk evaluasi peremajaan armada.',
                'indicators' => ['high_frequency_count' => 0],
                'recommendations' => [],
            ];
        }

        $rev = (float) $metrics['revenue']['total'];
        $costRatio = $rev > 0 ? round(($metrics['maintenance']['total_cost'] / $rev) * 100, 2) : null;
        $recs = [];
        foreach ($metrics['maintenance']['high_frequency_vehicles'] as $v) {
            if ($v['count'] >= 3) {
                $recs[] = [
                    'priority' => 'MEDIUM',
                    'message' => "Unit {$v['label']} mengalami {$v['count']} kali maintenance pada periode ini; evaluasi kelayakan pensiun/penggantian.",
                ];
            }
        }

        return [
            'sufficient_data' => true,
            'summary' => 'Kandidat fleet retirement berdasarkan frekuensi maintenance, biaya, dan downtime. Keputusan akhir tetap pada manajemen.',
            'indicators' => [
                'maintenance_cost_ratio_pct' => $costRatio,
                'downtime_hours' => $metrics['maintenance']['downtime_hours'],
            ],
            'recommendations' => $recs,
        ];
    }

    private function analyzeBranches(array $metrics, CarbonInterface $start, CarbonInterface $end, ?array $branchIds): array
    {
        if (! $metrics['data_available'] || empty($metrics['branch_breakdown'])) {
            return [
                'sufficient_data' => false,
                'summary' => 'Data performa lintas cabang belum lengkap untuk perbandingan KPI.',
                'indicators' => [],
                'recommendations' => [],
            ];
        }

        $branches = Branch::query()->pluck('name', 'id');
        $bookingsByBranch = Reservation::query()
            ->selectRaw('branch_id, COUNT(*) as total')
            ->whereBetween('start_at', [$start->copy()->startOfDay(), $end->copy()->endOfDay()])
            ->when($branchIds !== null, fn ($q) => $q->whereIn('branch_id', $branchIds))
            ->groupBy('branch_id')
            ->pluck('total', 'branch_id');

        $rows = [];
        foreach ($metrics['branch_breakdown'] as $b) {
            $bid = $b['branch_id'];
            $rows[] = [
                'branch_id' => $bid,
                'branch_name' => $branches->get($bid) ?? "Cabang #{$bid}",
                'revenue' => $b['revenue'],
                'bookings' => (int) ($bookingsByBranch->get($bid) ?? 0),
                'utilization_pct' => $b['utilization_pct'],
                'maintenance_cost' => $b['maintenance_cost'],
            ];
        }
        usort($rows, fn ($a, $b) => $b['revenue'] <=> $a['revenue']);

        return [
            'sufficient_data' => true,
            'summary' => 'Perbandingan performa cabang berdasarkan revenue, booking, utilisasi, dan biaya maintenance.',
            'indicators' => ['branches' => $rows],
            'recommendations' => [],
        ];
    }
}
