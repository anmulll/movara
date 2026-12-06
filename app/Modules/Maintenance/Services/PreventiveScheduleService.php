<?php

namespace App\Modules\Maintenance\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Maintenance\Enums\ScheduleStatus;
use App\Modules\Maintenance\Events\MaintenanceScheduleDue;
use App\Modules\Maintenance\Exceptions\MaintenanceException;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class PreventiveScheduleService
{
    public function __construct(
        private readonly AuditLogger $audit,
    ) {}

    public function create(array $data, ?User $actor = null): MaintenanceSchedule
    {
        $lastServiceAt = isset($data['last_service_at']) && $data['last_service_at'] !== null
            ? Carbon::parse($data['last_service_at'])
            : null;
        $intervalDays = isset($data['interval_days']) ? (int) $data['interval_days'] : null;
        $intervalKm = isset($data['interval_km']) ? (float) $data['interval_km'] : null;
        $lastServiceKm = isset($data['last_service_odometer_km']) ? (float) $data['last_service_odometer_km'] : null;
        $lastKnownKm = isset($data['last_known_odometer_km'])
            ? (float) $data['last_known_odometer_km']
            : $lastServiceKm;

        $dueDate = isset($data['due_date']) && $data['due_date'] !== null
            ? Carbon::parse($data['due_date'])
            : ($intervalDays !== null ? ($lastServiceAt ?? now())->copy()->addDays($intervalDays) : null);

        $dueKm = isset($data['due_odometer_km']) && $data['due_odometer_km'] !== null
            ? (float) $data['due_odometer_km']
            : null;

        if ($dueKm === null && $intervalKm !== null) {
            $baseKm = $lastServiceKm ?? $lastKnownKm;
            if ($baseKm === null) {
                throw new MaintenanceException('Kilometer awal atau target odometer wajib diisi jika menggunakan interval kilometer.');
            }
            $dueKm = round($baseKm + $intervalKm, 1);
        }

        if ($dueDate === null && $dueKm === null) {
            throw new MaintenanceException('Jadwal preventive wajib memiliki target tanggal atau target kilometer.');
        }

        return DB::transaction(function () use ($data, $actor, $lastServiceAt, $intervalDays, $intervalKm, $lastServiceKm, $lastKnownKm, $dueDate, $dueKm) {
            $schedule = new MaintenanceSchedule([
                'vehicle_id' => (int) $data['vehicle_id'],
                'branch_id' => (int) $data['branch_id'],
                'maintenance_type' => trim((string) $data['maintenance_type']),
                'interval_days' => $intervalDays,
                'interval_km' => $intervalKm,
                'last_service_at' => $lastServiceAt,
                'last_service_odometer_km' => $lastServiceKm,
                'due_date' => $dueDate,
                'due_odometer_km' => $dueKm,
                'last_known_odometer_km' => $lastKnownKm,
                'status' => ScheduleStatus::Scheduled,
                'notes' => $data['notes'] ?? null,
                'created_by' => $actor?->id,
            ]);

            $evaluated = $this->determineStatus($schedule, $lastKnownKm, now());
            $schedule->status = $evaluated;
            $schedule->save();

            $this->audit->record(
                action: 'maintenance.schedule.create',
                module: 'maintenance',
                subject: $schedule,
                old: null,
                new: $schedule->only(['vehicle_id', 'branch_id', 'maintenance_type', 'due_date', 'due_odometer_km', 'status']),
                userId: $actor?->id,
                branchId: $schedule->branch_id,
            );

            if ($evaluated === ScheduleStatus::Due) {
                $reason = $this->buildDueReason($schedule, $lastKnownKm, now());
                DB::afterCommit(fn () => MaintenanceScheduleDue::dispatch($schedule->fresh(), $reason));
            }

            return $schedule;
        });
    }

    public function determineStatus(
        MaintenanceSchedule $schedule,
        ?float $currentOdometerKm = null,
        ?CarbonInterface $asOf = null,
    ): ScheduleStatus {
        if (in_array($schedule->status, [ScheduleStatus::Completed, ScheduleStatus::Cancelled], true)) {
            return $schedule->status;
        }

        $now = $asOf ?? now();
        $km = $currentOdometerKm ?? ($schedule->last_known_odometer_km !== null ? (float) $schedule->last_known_odometer_km : null);

        $isDateDue = $schedule->due_date !== null && $now->greaterThanOrEqualTo($schedule->due_date);
        $isKmDue = $schedule->due_odometer_km !== null
            && $km !== null
            && $km >= (float) $schedule->due_odometer_km;

        if ($isDateDue || $isKmDue) {
            return ScheduleStatus::Due;
        }

        $upcomingDays = (int) config('maintenance.upcoming_days', 7);
        $upcomingKm = (float) config('maintenance.upcoming_km', 500);

        $isDateUpcoming = $schedule->due_date !== null
            && $now->greaterThanOrEqualTo($schedule->due_date->copy()->subDays($upcomingDays));
        $isKmUpcoming = $schedule->due_odometer_km !== null
            && $km !== null
            && $km >= ((float) $schedule->due_odometer_km - $upcomingKm);

        if ($isDateUpcoming || $isKmUpcoming) {
            return ScheduleStatus::Upcoming;
        }

        return ScheduleStatus::Scheduled;
    }

    /**
     * Perbarui odometer terbaru kendaraan dan evaluasi ulang seluruh jadwal aktif kendaraan.
     *
     * @return list<MaintenanceSchedule>
     */
    public function syncVehicleOdometer(int $vehicleId, float $currentOdometerKm, ?User $actor = null): array
    {
        if ($currentOdometerKm < 0) {
            throw new MaintenanceException('Kilometer kendaraan tidak boleh negatif.');
        }

        $updated = [];

        DB::transaction(function () use ($vehicleId, $currentOdometerKm, $actor, &$updated) {
            $schedules = MaintenanceSchedule::query()
                ->where('vehicle_id', $vehicleId)
                ->whereIn('status', [
                    ScheduleStatus::Scheduled->value,
                    ScheduleStatus::Upcoming->value,
                    ScheduleStatus::Due->value,
                ])
                ->lockForUpdate()
                ->get();

            foreach ($schedules as $schedule) {
                $oldStatus = $schedule->status;
                $newStatus = $this->determineStatus($schedule, $currentOdometerKm, now());

                $schedule->last_known_odometer_km = $currentOdometerKm;
                $schedule->status = $newStatus;
                $schedule->save();

                if ($oldStatus !== $newStatus) {
                    $this->audit->record(
                        action: 'maintenance.schedule.status_changed',
                        module: 'maintenance',
                        subject: $schedule,
                        old: ['status' => $oldStatus->value],
                        new: ['status' => $newStatus->value, 'odometer_km' => $currentOdometerKm],
                        userId: $actor?->id,
                        branchId: $schedule->branch_id,
                    );

                    if ($newStatus === ScheduleStatus::Due) {
                        $reason = $this->buildDueReason($schedule, $currentOdometerKm, now());
                        DB::afterCommit(fn () => MaintenanceScheduleDue::dispatch($schedule->fresh(), $reason));
                    }
                }

                $updated[] = $schedule;
            }
        });

        return $updated;
    }

    /** Evaluasi periodik (idempotent untuk scheduler). Mengembalikan jumlah jadwal yang baru masuk status Due. */
    public function evaluateDueSchedules(?CarbonInterface $asOf = null): int
    {
        $now = $asOf ?? now();
        $newlyDueCount = 0;

        MaintenanceSchedule::query()
            ->whereIn('status', [
                ScheduleStatus::Scheduled->value,
                ScheduleStatus::Upcoming->value,
            ])
            ->chunkById(100, function ($schedules) use ($now, &$newlyDueCount) {
                foreach ($schedules as $schedule) {
                    DB::transaction(function () use ($schedule, $now, &$newlyDueCount) {
                        /** @var MaintenanceSchedule|null $locked */
                        $locked = MaintenanceSchedule::query()->whereKey($schedule->id)->lockForUpdate()->first();
                        if (! $locked || in_array($locked->status, [ScheduleStatus::Completed, ScheduleStatus::Cancelled, ScheduleStatus::Due], true)) {
                            return;
                        }

                        $newStatus = $this->determineStatus($locked, null, $now);
                        if ($newStatus === $locked->status) {
                            return;
                        }

                        $oldStatus = $locked->status;
                        $locked->status = $newStatus;
                        $locked->save();

                        $this->audit->record(
                            action: 'maintenance.schedule.status_changed',
                            module: 'maintenance',
                            subject: $locked,
                            old: ['status' => $oldStatus->value],
                            new: ['status' => $newStatus->value],
                            userId: null,
                            branchId: $locked->branch_id,
                        );

                        if ($newStatus === ScheduleStatus::Due) {
                            $newlyDueCount++;
                            $reason = $this->buildDueReason($locked, null, $now);
                            DB::afterCommit(fn () => MaintenanceScheduleDue::dispatch($locked->fresh(), $reason));
                        }
                    });
                }
            });

        return $newlyDueCount;
    }

    public function cancel(MaintenanceSchedule $schedule, string $reason, User $actor): MaintenanceSchedule
    {
        if (in_array($schedule->status, [ScheduleStatus::Completed, ScheduleStatus::Cancelled], true)) {
            throw new MaintenanceException('Jadwal maintenance sudah selesai atau dibatalkan.');
        }

        return DB::transaction(function () use ($schedule, $reason, $actor) {
            $oldStatus = $schedule->status->value;
            $schedule->status = ScheduleStatus::Cancelled;
            $schedule->notes = trim(($schedule->notes ? $schedule->notes."\n" : '')."[Dibatalkan] {$reason}");
            $schedule->save();

            $this->audit->record(
                action: 'maintenance.schedule.cancel',
                module: 'maintenance',
                subject: $schedule,
                old: ['status' => $oldStatus],
                new: ['status' => ScheduleStatus::Cancelled->value, 'reason' => $reason],
                userId: $actor->id,
                branchId: $schedule->branch_id,
            );

            return $schedule;
        });
    }

    private function buildDueReason(MaintenanceSchedule $schedule, ?float $km, CarbonInterface $asOf): string
    {
        $parts = [];
        if ($schedule->due_date !== null && $asOf->greaterThanOrEqualTo($schedule->due_date)) {
            $parts[] = 'melewati tanggal target ('.$schedule->due_date->format('Y-m-d').')';
        }
        $effectiveKm = $km ?? ($schedule->last_known_odometer_km !== null ? (float) $schedule->last_known_odometer_km : null);
        if ($schedule->due_odometer_km !== null && $effectiveKm !== null && $effectiveKm >= (float) $schedule->due_odometer_km) {
            $parts[] = "mencapai odometer {$effectiveKm} km (target {$schedule->due_odometer_km} km)";
        }

        return $parts !== [] ? implode(' dan ', $parts) : 'jadwal jatuh tempo';
    }
}
