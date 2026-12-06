<?php

namespace App\Modules\Maintenance\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Maintenance\Exceptions\MaintenanceException;
use App\Modules\Maintenance\Models\MaintenancePrediction;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * PR-010 Predictive Maintenance.
 * Menggunakan baseline rule-based transparan (rule_baseline_v1) sesuai catatan Bagian 10 dokumen Shalom.
 */
class PredictiveMaintenanceService
{
    public const MODEL_VERSION = 'rule_baseline_v1';

    public function __construct(
        private readonly PreventiveScheduleService $schedules,
        private readonly AuditLogger $audit,
    ) {}

    public function evaluateVehicle(Vehicle $vehicle, ?User $actor = null): MaintenancePrediction
    {
        $odometer = (float) $vehicle->odometer_km;
        $ageYears = max(0, now()->year - (int) $vehicle->year);

        $recentBookings = Reservation::query()
            ->where('vehicle_id', $vehicle->id)
            ->where('start_at', '>=', now()->subDays(90))
            ->whereNotIn('status', [ReservationStatus::Cancelled->value, ReservationStatus::Expired->value])
            ->count();

        $woBase = MaintenanceWorkOrder::query()
            ->where('vehicle_id', $vehicle->id)
            ->where('opened_at', '>=', now()->subDays(180));

        $workOrders180d = (clone $woBase)->count();
        $corrective180d = (clone $woBase)->where('maintenance_type', 'corrective')->count();
        $totalCost180d = (float) (clone $woBase)->sum('total_cost');
        $downtime180d = (int) (clone $woBase)->sum('downtime_minutes');

        $factors = [];
        $score = 0;

        if ($odometer >= 100000) {
            $score += 25;
            $factors[] = ['code' => 'high_odometer', 'label' => 'Kilometer >= 100.000 km', 'points' => 25, 'value' => $odometer];
        } elseif ($odometer >= 50000) {
            $score += 15;
            $factors[] = ['code' => 'moderate_odometer', 'label' => 'Kilometer >= 50.000 km', 'points' => 15, 'value' => $odometer];
        }

        if ($ageYears >= 6) {
            $score += 20;
            $factors[] = ['code' => 'vehicle_age_high', 'label' => 'Umur kendaraan >= 6 tahun', 'points' => 20, 'value' => $ageYears];
        } elseif ($ageYears >= 4) {
            $score += 10;
            $factors[] = ['code' => 'vehicle_age_moderate', 'label' => 'Umur kendaraan >= 4 tahun', 'points' => 10, 'value' => $ageYears];
        }

        if ($recentBookings >= 10) {
            $score += 20;
            $factors[] = ['code' => 'high_usage_frequency', 'label' => 'Frekuensi booking 90 hari >= 10', 'points' => 20, 'value' => $recentBookings];
        } elseif ($recentBookings >= 5) {
            $score += 10;
            $factors[] = ['code' => 'moderate_usage_frequency', 'label' => 'Frekuensi booking 90 hari >= 5', 'points' => 10, 'value' => $recentBookings];
        }

        if ($corrective180d >= 2 || $workOrders180d >= 3) {
            $score += 25;
            $factors[] = ['code' => 'frequent_maintenance', 'label' => 'Histori maintenance/kerusakan tinggi (180 hari)', 'points' => 25, 'value' => ['work_orders' => $workOrders180d, 'corrective' => $corrective180d]];
        } elseif ($workOrders180d >= 1) {
            $score += 15;
            $factors[] = ['code' => 'recent_maintenance', 'label' => 'Memiliki riwayat maintenance dalam 180 hari', 'points' => 15, 'value' => ['work_orders' => $workOrders180d, 'corrective' => $corrective180d]];
        }

        if ($totalCost180d >= 3000000 || $downtime180d >= 600) {
            $score += 10;
            $factors[] = ['code' => 'high_cost_or_downtime', 'label' => 'Biaya >= 3 jt atau downtime >= 10 jam (180 hari)', 'points' => 10, 'value' => ['cost' => $totalCost180d, 'downtime_minutes' => $downtime180d]];
        }

        $score = min(100, $score);
        [$risk, $action, $dueDate] = match (true) {
            $score >= 81 => ['CRITICAL', 'Segera jadwalkan inspeksi menyeluruh & servis prioritas (risiko kerusakan tinggi).', now()->addDays(2)->toDateString()],
            $score >= 61 => ['HIGH', 'Jadwalkan preventive/corrective maintenance dalam 7 hari ke depan.', now()->addDays(7)->toDateString()],
            $score >= 31 => ['MEDIUM', 'Pantau kondisi unit dan jadwalkan servis berkala dalam 14 hari.', now()->addDays(14)->toDateString()],
            default => ['LOW', 'Kondisi riwayat masih normal; lanjutkan jadwal servis rutin.', null],
        };

        $prediction = MaintenancePrediction::create([
            'vehicle_id' => $vehicle->id,
            'branch_id' => $vehicle->branch_id,
            'model_version' => self::MODEL_VERSION,
            'predicted_risk' => $risk,
            'risk_score' => $score,
            'recommended_action' => $action,
            'recommended_due_date' => $dueDate,
            'input_snapshot_json' => [
                'odometer_km' => $odometer,
                'vehicle_year' => $vehicle->year,
                'vehicle_age_years' => $ageYears,
                'recent_bookings_90d' => $recentBookings,
                'work_orders_180d' => $workOrders180d,
                'corrective_orders_180d' => $corrective180d,
                'total_cost_180d' => $totalCost180d,
                'downtime_minutes_180d' => $downtime180d,
                'triggered_factors' => $factors,
            ],
            'status' => 'pending',
            'generated_by' => $actor?->id,
            'generated_at' => now(),
        ]);

        $this->audit->record(
            'maintenance.prediction.generate',
            'maintenance',
            $prediction,
            new: ['vehicle_id' => $vehicle->id, 'predicted_risk' => $risk, 'risk_score' => $score],
            userId: $actor?->id,
            branchId: $vehicle->branch_id,
        );

        return $prediction;
    }

    /** @return Collection<int, MaintenancePrediction> */
    public function evaluateFleet(User $actor, ?int $branchId = null): Collection
    {
        $query = Vehicle::query()->visibleTo($actor);
        if ($branchId !== null) {
            if (! $actor->canAccessBranch($branchId)) {
                throw new MaintenanceException('Anda tidak memiliki akses ke cabang yang dipilih.');
            }
            $query->where('branch_id', $branchId);
        }

        return $query->get()->map(fn (Vehicle $v) => $this->evaluateVehicle($v, $actor));
    }

    public function scheduleFromPrediction(MaintenancePrediction $prediction, User $actor, ?string $maintenanceType = null): MaintenanceSchedule
    {
        if (! $actor->can('maintenance.manage-schedules') || ! $actor->canAccessBranch($prediction->branch_id)) {
            throw new MaintenanceException('Anda tidak berwenang menjadwalkan tindak lanjut prediksi ini.');
        }

        if ($prediction->status !== 'pending') {
            throw new MaintenanceException('Prediksi ini sudah ditindaklanjuti.');
        }

        return DB::transaction(function () use ($prediction, $actor, $maintenanceType) {
            $vehicle = Vehicle::findOrFail($prediction->vehicle_id);

            $schedule = $this->schedules->create([
                'vehicle_id' => $vehicle->id,
                'branch_id' => $prediction->branch_id,
                'maintenance_type' => $maintenanceType ?: "Servis Prediktif ({$prediction->predicted_risk})",
                'due_date' => $prediction->recommended_due_date ?? now()->addDays(7)->toDateString(),
                'due_odometer_km' => (int) ceil((float) $vehicle->odometer_km + 1000),
                'last_known_odometer_km' => (int) floor((float) $vehicle->odometer_km),
                'notes' => "Ditindaklanjuti dari prediksi #{$prediction->id} (skor {$prediction->risk_score}): {$prediction->recommended_action}",
            ], $actor);

            $prediction->update([
                'status' => 'scheduled',
                'followed_up_schedule_id' => $schedule->id,
            ]);

            $this->audit->record(
                'maintenance.prediction.schedule',
                'maintenance',
                $prediction,
                old: ['status' => 'pending'],
                new: ['status' => 'scheduled', 'schedule_id' => $schedule->id],
                userId: $actor->id,
                branchId: $prediction->branch_id,
            );

            return $schedule;
        });
    }

    public function dismiss(MaintenancePrediction $prediction, User $actor): MaintenancePrediction
    {
        if (! $actor->can('maintenance.manage-schedules') || ! $actor->canAccessBranch($prediction->branch_id)) {
            throw new MaintenanceException('Anda tidak berwenang menutup prediksi ini.');
        }

        if ($prediction->status !== 'pending') {
            throw new MaintenanceException('Prediksi ini sudah ditindaklanjuti.');
        }

        $prediction->update(['status' => 'dismissed']);

        $this->audit->record(
            'maintenance.prediction.dismiss',
            'maintenance',
            $prediction,
            old: ['status' => 'pending'],
            new: ['status' => 'dismissed'],
            userId: $actor->id,
            branchId: $prediction->branch_id,
        );

        return $prediction;
    }
}
