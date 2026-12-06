<?php

namespace App\Modules\Maintenance\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Maintenance\Enums\MaintenanceType;
use App\Modules\Maintenance\Enums\ScheduleStatus;
use App\Modules\Maintenance\Enums\WorkOrderPriority;
use App\Modules\Maintenance\Enums\WorkOrderStatus;
use App\Modules\Maintenance\Events\MaintenanceWorkOrderStatusChanged;
use App\Modules\Maintenance\Exceptions\MaintenanceException;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceSparePartUsage;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Models\SparePart;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WorkOrderService
{
    public function __construct(
        private readonly AuditLogger $audit,
    ) {}

    public function create(array $data, User $actor): MaintenanceWorkOrder
    {
        $branchId = (int) $data['branch_id'];
        $technicianId = isset($data['assigned_technician_id']) && $data['assigned_technician_id'] !== null
            ? (int) $data['assigned_technician_id']
            : null;

        if ($technicianId !== null) {
            $this->assertValidTechnician($technicianId, $branchId);
        }

        $schedule = null;
        if (! empty($data['maintenance_schedule_id'])) {
            $schedule = MaintenanceSchedule::query()->findOrFail((int) $data['maintenance_schedule_id']);
            if ($schedule->branch_id !== $branchId || $schedule->vehicle_id !== (int) $data['vehicle_id']) {
                throw new MaintenanceException('Jadwal maintenance tidak cocok dengan kendaraan atau cabang work order.');
            }
            if (in_array($schedule->status, [ScheduleStatus::Completed, ScheduleStatus::Cancelled], true)) {
                throw new MaintenanceException('Jadwal maintenance yang sudah selesai atau dibatalkan tidak dapat dibuatkan work order.');
            }
        }

        return DB::transaction(function () use ($data, $actor, $branchId, $technicianId, $schedule) {
            $laborCost = round((float) ($data['labor_cost'] ?? 0), 2);
            if ($laborCost < 0) {
                throw new MaintenanceException('Biaya jasa (labor cost) tidak boleh negatif.');
            }

            $wo = MaintenanceWorkOrder::create([
                'work_order_number' => $this->generateWorkOrderNumber(),
                'vehicle_id' => (int) $data['vehicle_id'],
                'branch_id' => $branchId,
                'maintenance_schedule_id' => $schedule?->id,
                'maintenance_type' => $data['maintenance_type'] instanceof MaintenanceType
                    ? $data['maintenance_type']
                    : MaintenanceType::from((string) $data['maintenance_type']),
                'source_type' => (string) ($data['source_type'] ?? ($schedule ? 'schedule' : 'manual')),
                'source_reference_id' => $data['source_reference_id'] ?? null,
                'title' => trim((string) $data['title']),
                'description' => $data['description'] ?? null,
                'priority' => $data['priority'] instanceof WorkOrderPriority
                    ? $data['priority']
                    : WorkOrderPriority::from((string) ($data['priority'] ?? 'medium')),
                'status' => WorkOrderStatus::Open,
                'assigned_technician_id' => $technicianId,
                'opened_by' => $actor->id,
                'opened_at' => now(),
                'odometer_at_service' => $data['odometer_at_service'] ?? null,
                'labor_cost' => $laborCost,
                'parts_cost' => 0,
                'total_cost' => $laborCost,
            ]);

            $this->audit->record(
                action: 'maintenance.work_order.create',
                module: 'maintenance',
                subject: $wo,
                old: null,
                new: $wo->only(['work_order_number', 'vehicle_id', 'branch_id', 'maintenance_type', 'priority', 'status', 'assigned_technician_id']),
                userId: $actor->id,
                branchId: $wo->branch_id,
            );

            DB::afterCommit(fn () => MaintenanceWorkOrderStatusChanged::dispatch($wo->fresh(), 'none', WorkOrderStatus::Open->value));

            return $wo;
        });
    }

    public function assignTechnician(MaintenanceWorkOrder $workOrder, int $technicianId, User $actor): MaintenanceWorkOrder
    {
        if (in_array($workOrder->status, [WorkOrderStatus::Verified, WorkOrderStatus::Cancelled], true)) {
            throw new MaintenanceException('Work order yang sudah selesai diverifikasi atau dibatalkan tidak dapat diubah teknisinya.');
        }

        $this->assertValidTechnician($technicianId, $workOrder->branch_id);

        return DB::transaction(function () use ($workOrder, $technicianId, $actor) {
            $oldTech = $workOrder->assigned_technician_id;
            $workOrder->assigned_technician_id = $technicianId;
            $workOrder->save();

            $this->audit->record(
                action: 'maintenance.work_order.assign',
                module: 'maintenance',
                subject: $workOrder,
                old: ['assigned_technician_id' => $oldTech],
                new: ['assigned_technician_id' => $technicianId],
                userId: $actor->id,
                branchId: $workOrder->branch_id,
            );

            return $workOrder;
        });
    }

    public function startWork(MaintenanceWorkOrder $workOrder, User $actor, ?float $odometerAtService = null): MaintenanceWorkOrder
    {
        if ($workOrder->status !== WorkOrderStatus::Open) {
            throw new MaintenanceException('Hanya work order berstatus open yang dapat dimulai.');
        }

        return DB::transaction(function () use ($workOrder, $actor, $odometerAtService) {
            $oldStatus = $workOrder->status->value;
            $workOrder->status = WorkOrderStatus::InProgress;
            $workOrder->started_at = now();
            if ($odometerAtService !== null) {
                $workOrder->odometer_at_service = $odometerAtService;
            }
            if ($workOrder->assigned_technician_id === null && $actor->hasRole(RoleName::Teknisi->value)) {
                $workOrder->assigned_technician_id = $actor->id;
            }
            $workOrder->save();

            $this->audit->record(
                action: 'maintenance.work_order.start',
                module: 'maintenance',
                subject: $workOrder,
                old: ['status' => $oldStatus],
                new: ['status' => WorkOrderStatus::InProgress->value, 'started_at' => $workOrder->started_at?->toIso8601String()],
                userId: $actor->id,
                branchId: $workOrder->branch_id,
            );

            DB::afterCommit(fn () => MaintenanceWorkOrderStatusChanged::dispatch($workOrder->fresh(), $oldStatus, WorkOrderStatus::InProgress->value));

            return $workOrder;
        });
    }

    public function addSparePartUsage(
        MaintenanceWorkOrder $workOrder,
        int $sparePartId,
        float $quantity,
        ?float $unitCost,
        ?string $notes,
        User $actor,
    ): MaintenanceSparePartUsage {
        if (! in_array($workOrder->status, [WorkOrderStatus::Open, WorkOrderStatus::InProgress], true)) {
            throw new MaintenanceException('Pemakaian sparepart hanya dapat ditambahkan saat work order open atau in_progress.');
        }

        if ($quantity <= 0) {
            throw new MaintenanceException('Jumlah pemakaian sparepart harus lebih dari 0.');
        }

        $part = SparePart::query()->findOrFail($sparePartId);
        if (! $part->is_active) {
            throw new MaintenanceException('Sparepart tidak aktif dan tidak dapat digunakan.');
        }

        $resolvedUnitCost = $unitCost ?? (float) $part->default_unit_cost;
        if ($resolvedUnitCost < 0) {
            throw new MaintenanceException('Harga satuan sparepart tidak boleh negatif.');
        }

        return DB::transaction(function () use ($workOrder, $part, $quantity, $resolvedUnitCost, $notes, $actor) {
            /** @var MaintenanceWorkOrder $lockedWo */
            $lockedWo = MaintenanceWorkOrder::query()->whereKey($workOrder->id)->lockForUpdate()->firstOrFail();

            $lineTotal = round($quantity * $resolvedUnitCost, 2);

            $usage = MaintenanceSparePartUsage::create([
                'work_order_id' => $lockedWo->id,
                'spare_part_id' => $part->id,
                'quantity' => round($quantity, 2),
                'unit_cost' => round($resolvedUnitCost, 2),
                'total_cost' => $lineTotal,
                'notes' => $notes,
            ]);

            $this->recalculateCosts($lockedWo);

            $this->audit->record(
                action: 'maintenance.work_order.spare_part.add',
                module: 'maintenance',
                subject: $lockedWo,
                old: null,
                new: [
                    'spare_part_id' => $part->id,
                    'part_code' => $part->part_code,
                    'quantity' => $usage->quantity,
                    'total_cost' => $usage->total_cost,
                    'work_order_total_cost' => $lockedWo->total_cost,
                ],
                userId: $actor->id,
                branchId: $lockedWo->branch_id,
            );

            return $usage;
        });
    }

    public function completeWork(MaintenanceWorkOrder $workOrder, array $data, User $actor): MaintenanceWorkOrder
    {
        if (! in_array($workOrder->status, [WorkOrderStatus::Open, WorkOrderStatus::InProgress], true)) {
            throw new MaintenanceException('Hanya work order open atau in_progress yang dapat diselesaikan.');
        }

        $laborCost = isset($data['labor_cost']) ? round((float) $data['labor_cost'], 2) : (float) $workOrder->labor_cost;
        if ($laborCost < 0) {
            throw new MaintenanceException('Biaya jasa tidak boleh negatif.');
        }

        return DB::transaction(function () use ($workOrder, $data, $laborCost, $actor) {
            /** @var MaintenanceWorkOrder $lockedWo */
            $lockedWo = MaintenanceWorkOrder::query()->whereKey($workOrder->id)->lockForUpdate()->firstOrFail();
            $oldStatus = $lockedWo->status->value;
            $completedAt = now();

            $lockedWo->status = WorkOrderStatus::Completed;
            $lockedWo->started_at = $lockedWo->started_at ?? $lockedWo->opened_at;
            $lockedWo->completed_at = $completedAt;
            $lockedWo->labor_cost = $laborCost;
            if (isset($data['odometer_at_service']) && $data['odometer_at_service'] !== null) {
                $lockedWo->odometer_at_service = (float) $data['odometer_at_service'];
            }
            $lockedWo->downtime_minutes = isset($data['downtime_minutes']) && $data['downtime_minutes'] !== null
                ? (int) $data['downtime_minutes']
                : (int) max(0, $lockedWo->started_at->diffInMinutes($completedAt));
            if (isset($data['result_notes'])) {
                $lockedWo->result_notes = $data['result_notes'];
            }

            $this->recalculateCosts($lockedWo);

            $this->audit->record(
                action: 'maintenance.work_order.complete',
                module: 'maintenance',
                subject: $lockedWo,
                old: ['status' => $oldStatus],
                new: [
                    'status' => WorkOrderStatus::Completed->value,
                    'total_cost' => $lockedWo->total_cost,
                    'downtime_minutes' => $lockedWo->downtime_minutes,
                ],
                userId: $actor->id,
                branchId: $lockedWo->branch_id,
            );

            DB::afterCommit(fn () => MaintenanceWorkOrderStatusChanged::dispatch($lockedWo->fresh(), $oldStatus, WorkOrderStatus::Completed->value));

            return $lockedWo;
        });
    }

    public function verifyWorkOrder(
        MaintenanceWorkOrder $workOrder,
        bool $inspectionPassed,
        ?string $notes,
        User $actor,
    ): MaintenanceWorkOrder {
        if ($workOrder->status !== WorkOrderStatus::Completed) {
            throw new MaintenanceException('Hanya work order berstatus completed yang dapat diverifikasi kelayakannya.');
        }

        return DB::transaction(function () use ($workOrder, $inspectionPassed, $notes, $actor) {
            /** @var MaintenanceWorkOrder $lockedWo */
            $lockedWo = MaintenanceWorkOrder::query()->whereKey($workOrder->id)->lockForUpdate()->firstOrFail();
            $oldStatus = $lockedWo->status->value;

            $lockedWo->status = WorkOrderStatus::Verified;
            $lockedWo->verified_by = $actor->id;
            $lockedWo->verified_at = now();
            $lockedWo->inspection_passed = $inspectionPassed;
            if ($notes !== null && trim($notes) !== '') {
                $lockedWo->result_notes = trim(($lockedWo->result_notes ? $lockedWo->result_notes."\n" : '')."[Verifikasi] {$notes}");
            }
            $lockedWo->save();

            if ($inspectionPassed && $lockedWo->maintenance_schedule_id !== null) {
                $schedule = MaintenanceSchedule::query()
                    ->whereKey($lockedWo->maintenance_schedule_id)
                    ->lockForUpdate()
                    ->first();

                if ($schedule && ! in_array($schedule->status, [ScheduleStatus::Completed, ScheduleStatus::Cancelled], true)) {
                    $schedule->status = ScheduleStatus::Completed;
                    $schedule->last_service_at = $lockedWo->completed_at ?? now();
                    if ($lockedWo->odometer_at_service !== null) {
                        $schedule->last_service_odometer_km = $lockedWo->odometer_at_service;
                        $schedule->last_known_odometer_km = $lockedWo->odometer_at_service;
                    }
                    $schedule->save();
                }
            }

            $this->audit->record(
                action: 'maintenance.work_order.verify',
                module: 'maintenance',
                subject: $lockedWo,
                old: ['status' => $oldStatus],
                new: [
                    'status' => WorkOrderStatus::Verified->value,
                    'inspection_passed' => $inspectionPassed,
                ],
                userId: $actor->id,
                branchId: $lockedWo->branch_id,
            );

            DB::afterCommit(fn () => MaintenanceWorkOrderStatusChanged::dispatch($lockedWo->fresh(), $oldStatus, WorkOrderStatus::Verified->value));

            return $lockedWo;
        });
    }

    public function cancel(MaintenanceWorkOrder $workOrder, string $reason, User $actor): MaintenanceWorkOrder
    {
        if (! in_array($workOrder->status, [WorkOrderStatus::Open, WorkOrderStatus::InProgress], true)) {
            throw new MaintenanceException('Hanya work order open atau in_progress yang dapat dibatalkan.');
        }

        return DB::transaction(function () use ($workOrder, $reason, $actor) {
            $oldStatus = $workOrder->status->value;
            $workOrder->status = WorkOrderStatus::Cancelled;
            $workOrder->result_notes = trim(($workOrder->result_notes ? $workOrder->result_notes."\n" : '')."[Dibatalkan] {$reason}");
            $workOrder->save();

            $this->audit->record(
                action: 'maintenance.work_order.cancel',
                module: 'maintenance',
                subject: $workOrder,
                old: ['status' => $oldStatus],
                new: ['status' => WorkOrderStatus::Cancelled->value, 'reason' => $reason],
                userId: $actor->id,
                branchId: $workOrder->branch_id,
            );

            DB::afterCommit(fn () => MaintenanceWorkOrderStatusChanged::dispatch($workOrder->fresh(), $oldStatus, WorkOrderStatus::Cancelled->value));

            return $workOrder;
        });
    }

    private function recalculateCosts(MaintenanceWorkOrder $workOrder): void
    {
        $partsCost = (float) MaintenanceSparePartUsage::query()
            ->where('work_order_id', $workOrder->id)
            ->sum('total_cost');

        $workOrder->parts_cost = round($partsCost, 2);
        $workOrder->total_cost = round($workOrder->parts_cost + (float) $workOrder->labor_cost, 2);
        $workOrder->save();
    }

    private function assertValidTechnician(int $technicianId, int $branchId): void
    {
        $technician = User::query()->find($technicianId);
        if (! $technician || ! $technician->hasRole(RoleName::Teknisi->value)) {
            throw new MaintenanceException('Penanggung jawab yang dipilih harus memiliki role Teknisi.');
        }

        if (! $technician->canAccessBranch($branchId)) {
            throw new MaintenanceException('Teknisi tidak memiliki akses ke cabang work order ini.');
        }
    }

    private function generateWorkOrderNumber(): string
    {
        do {
            $code = 'WO-'.now()->format('Ymd').'-'.Str::upper(Str::random(5));
        } while (MaintenanceWorkOrder::query()->where('work_order_number', $code)->exists());

        return $code;
    }
}
