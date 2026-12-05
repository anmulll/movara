<?php

namespace App\Modules\Maintenance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Maintenance\Exceptions\MaintenanceException;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Models\SparePart;
use App\Modules\Maintenance\Services\PreventiveScheduleService;
use App\Modules\Maintenance\Services\SparePartService;
use App\Modules\Maintenance\Services\WorkOrderService;
use App\Shared\Support\Contracts\MaintenanceBlockChecker;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class MaintenanceController extends Controller
{
    public function index(Request $request, MaintenanceBlockChecker $blockChecker): Response
    {
        $user = $request->user();
        abort_unless($user->can('maintenance.view'), 403);

        $vehicleFilter = $request->filled('vehicle_id') ? (int) $request->input('vehicle_id') : null;

        $schedules = MaintenanceSchedule::query()
            ->visibleTo($user)
            ->with(['branch'])
            ->when($vehicleFilter !== null, fn ($q) => $q->where('vehicle_id', $vehicleFilter))
            ->orderByRaw("CASE status WHEN 'due' THEN 1 WHEN 'upcoming' THEN 2 WHEN 'scheduled' THEN 3 WHEN 'completed' THEN 4 ELSE 5 END")
            ->orderBy('due_date')
            ->limit(100)
            ->get()
            ->map(fn (MaintenanceSchedule $s) => [
                'id' => $s->id,
                'vehicle_id' => $s->vehicle_id,
                'branch_id' => $s->branch_id,
                'branch_name' => $s->branch?->name,
                'maintenance_type' => $s->maintenance_type,
                'interval_days' => $s->interval_days,
                'interval_km' => $s->interval_km !== null ? (float) $s->interval_km : null,
                'due_date' => $s->due_date?->format('Y-m-d H:i'),
                'due_odometer_km' => $s->due_odometer_km !== null ? (float) $s->due_odometer_km : null,
                'last_known_odometer_km' => $s->last_known_odometer_km !== null ? (float) $s->last_known_odometer_km : null,
                'status' => $s->status->value,
                'notes' => $s->notes,
            ]);

        $workOrders = MaintenanceWorkOrder::query()
            ->visibleTo($user)
            ->with(['branch', 'technician', 'verifier', 'sparePartUsages.sparePart', 'schedule'])
            ->when($vehicleFilter !== null, fn ($q) => $q->where('vehicle_id', $vehicleFilter))
            ->latest('opened_at')
            ->limit(100)
            ->get()
            ->map(fn (MaintenanceWorkOrder $wo) => [
                'id' => $wo->id,
                'work_order_number' => $wo->work_order_number,
                'vehicle_id' => $wo->vehicle_id,
                'branch_id' => $wo->branch_id,
                'branch_name' => $wo->branch?->name,
                'maintenance_schedule_id' => $wo->maintenance_schedule_id,
                'maintenance_type' => $wo->maintenance_type->value,
                'source_type' => $wo->source_type,
                'title' => $wo->title,
                'description' => $wo->description,
                'priority' => $wo->priority->value,
                'status' => $wo->status->value,
                'assigned_technician_id' => $wo->assigned_technician_id,
                'technician_name' => $wo->technician?->name,
                'verified_by_name' => $wo->verifier?->name,
                'opened_at' => $wo->opened_at?->format('Y-m-d H:i'),
                'started_at' => $wo->started_at?->format('Y-m-d H:i'),
                'completed_at' => $wo->completed_at?->format('Y-m-d H:i'),
                'verified_at' => $wo->verified_at?->format('Y-m-d H:i'),
                'odometer_at_service' => $wo->odometer_at_service !== null ? (float) $wo->odometer_at_service : null,
                'labor_cost' => (float) $wo->labor_cost,
                'parts_cost' => (float) $wo->parts_cost,
                'total_cost' => (float) $wo->total_cost,
                'downtime_minutes' => $wo->downtime_minutes,
                'inspection_passed' => $wo->inspection_passed,
                'result_notes' => $wo->result_notes,
                'can_execute' => Gate::forUser($user)->allows('executeWorkOrder', $wo),
                'can_verify' => Gate::forUser($user)->allows('verifyWorkOrder', $wo),
                'can_manage' => Gate::forUser($user)->allows('manageWorkOrder', $wo),
                'usages' => $wo->sparePartUsages->map(fn ($u) => [
                    'id' => $u->id,
                    'part_code' => $u->sparePart?->part_code,
                    'part_name' => $u->sparePart?->name,
                    'unit' => $u->sparePart?->unit,
                    'quantity' => (float) $u->quantity,
                    'unit_cost' => (float) $u->unit_cost,
                    'total_cost' => (float) $u->total_cost,
                    'notes' => $u->notes,
                ])->all(),
            ]);

        $vehicleIds = $schedules->pluck('vehicle_id')
            ->merge($workOrders->pluck('vehicle_id'))
            ->unique()
            ->sort()
            ->values();

        $blockedVehicles = $vehicleIds
            ->map(function (int $vid) use ($blockChecker) {
                $reasons = $blockChecker->blockingReasons($vid);

                return [
                    'vehicle_id' => $vid,
                    'blocked' => $reasons !== [],
                    'reasons' => $reasons,
                ];
            })
            ->filter(fn (array $v) => $v['blocked'])
            ->values();

        $accessibleBranchIds = $user->accessibleBranchIds();
        $branches = Branch::query()
            ->where('is_active', true)
            ->when($accessibleBranchIds !== null, fn ($q) => $q->whereIn('id', $accessibleBranchIds))
            ->orderBy('name')
            ->get(['id', 'code', 'name']);

        $technicians = User::role(RoleName::Teknisi->value)
            ->with('branches:id')
            ->orderBy('name')
            ->get(['id', 'name', 'email'])
            ->map(fn (User $t) => [
                'id' => $t->id,
                'name' => $t->name,
                'branch_ids' => $t->branches->pluck('id')->all(),
            ]);

        $spareParts = SparePart::query()
            ->orderBy('part_code')
            ->get(['id', 'part_code', 'name', 'unit', 'default_unit_cost', 'is_active'])
            ->map(fn (SparePart $p) => [
                'id' => $p->id,
                'part_code' => $p->part_code,
                'name' => $p->name,
                'unit' => $p->unit,
                'default_unit_cost' => (float) $p->default_unit_cost,
                'is_active' => $p->is_active,
            ]);

        return Inertia::render('maintenance/index', [
            'schedules' => $schedules,
            'workOrders' => $workOrders,
            'spareParts' => $spareParts,
            'blockedVehicles' => $blockedVehicles,
            'branches' => $branches,
            'technicians' => $technicians,
            'filters' => [
                'vehicle_id' => $vehicleFilter,
            ],
            'permissions' => [
                'canManageSchedules' => $user->can('maintenance.manage-schedules'),
                'canManageWorkOrders' => $user->can('maintenance.manage-work-orders'),
                'canExecute' => $user->can('maintenance.execute'),
                'canVerify' => $user->can('maintenance.verify'),
                'canManageSpareParts' => $user->can('maintenance.manage-spare-parts'),
            ],
        ]);
    }

    public function storeSchedule(Request $request, PreventiveScheduleService $schedules): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('maintenance.manage-schedules'), 403);

        $data = $request->validate([
            'vehicle_id' => ['required', 'integer', 'min:1'],
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'maintenance_type' => ['required', 'string', 'max:100'],
            'interval_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
            'interval_km' => ['nullable', 'numeric', 'min:1'],
            'last_service_at' => ['nullable', 'date'],
            'last_service_odometer_km' => ['nullable', 'numeric', 'min:0'],
            'due_date' => ['nullable', 'date'],
            'due_odometer_km' => ['nullable', 'numeric', 'min:0'],
            'last_known_odometer_km' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        abort_unless($user->canAccessBranch((int) $data['branch_id']), 403);

        try {
            $schedule = $schedules->create($data, $user);
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Jadwal preventive #{$schedule->id} berhasil dibuat ({$schedule->status->value}).");
    }

    public function syncOdometer(Request $request, PreventiveScheduleService $schedules): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('maintenance.manage-schedules') || $user->can('maintenance.execute'), 403);

        $data = $request->validate([
            'vehicle_id' => ['required', 'integer', 'min:1'],
            'odometer_km' => ['required', 'numeric', 'min:0'],
        ]);

        $hasAccessibleSchedule = MaintenanceSchedule::query()
            ->visibleTo($user)
            ->where('vehicle_id', (int) $data['vehicle_id'])
            ->exists();
        abort_unless($hasAccessibleSchedule || $user->hasRole(RoleName::Owner->value), 403);

        try {
            $updated = $schedules->syncVehicleOdometer((int) $data['vehicle_id'], (float) $data['odometer_km'], $user);
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', count($updated).' jadwal kendaraan #'.$data['vehicle_id'].' dievaluasi ulang.');
    }

    public function cancelSchedule(Request $request, MaintenanceSchedule $schedule, PreventiveScheduleService $schedules): RedirectResponse
    {
        Gate::authorize('manageSchedule', $schedule);

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ]);

        try {
            $schedules->cancel($schedule, $data['reason'], $request->user());
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Jadwal #{$schedule->id} dibatalkan.");
    }

    public function storeWorkOrder(Request $request, WorkOrderService $workOrders): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('maintenance.manage-work-orders'), 403);

        $data = $request->validate([
            'vehicle_id' => ['required', 'integer', 'min:1'],
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'maintenance_schedule_id' => ['nullable', 'integer', 'exists:maintenance_schedules,id'],
            'maintenance_type' => ['required', 'in:preventive,corrective'],
            'source_type' => ['nullable', 'in:schedule,damage_report,inspection_failed,predictive,manual'],
            'source_reference_id' => ['nullable', 'integer', 'min:1'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:2000'],
            'priority' => ['required', 'in:low,medium,high,critical'],
            'assigned_technician_id' => ['nullable', 'integer', 'exists:users,id'],
            'odometer_at_service' => ['nullable', 'numeric', 'min:0'],
            'labor_cost' => ['nullable', 'numeric', 'min:0'],
        ]);

        abort_unless($user->canAccessBranch((int) $data['branch_id']), 403);

        try {
            $wo = $workOrders->create($data, $user);
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Work order {$wo->work_order_number} berhasil dibuat.");
    }

    public function assignTechnician(Request $request, MaintenanceWorkOrder $workOrder, WorkOrderService $workOrders): RedirectResponse
    {
        Gate::authorize('manageWorkOrder', $workOrder);

        $data = $request->validate([
            'assigned_technician_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        try {
            $workOrders->assignTechnician($workOrder, (int) $data['assigned_technician_id'], $request->user());
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Teknisi berhasil ditugaskan ke {$workOrder->work_order_number}.");
    }

    public function startWorkOrder(Request $request, MaintenanceWorkOrder $workOrder, WorkOrderService $workOrders): RedirectResponse
    {
        Gate::authorize('executeWorkOrder', $workOrder);

        $data = $request->validate([
            'odometer_at_service' => ['nullable', 'numeric', 'min:0'],
        ]);

        try {
            $workOrders->startWork(
                $workOrder,
                $request->user(),
                isset($data['odometer_at_service']) ? (float) $data['odometer_at_service'] : null,
            );
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Work order {$workOrder->work_order_number} dimulai.");
    }

    public function addSparePartUsage(Request $request, MaintenanceWorkOrder $workOrder, WorkOrderService $workOrders): RedirectResponse
    {
        Gate::authorize('executeWorkOrder', $workOrder);

        $data = $request->validate([
            'spare_part_id' => ['required', 'integer', 'exists:spare_parts,id'],
            'quantity' => ['required', 'numeric', 'gt:0'],
            'unit_cost' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:255'],
        ]);

        try {
            $workOrders->addSparePartUsage(
                $workOrder,
                (int) $data['spare_part_id'],
                (float) $data['quantity'],
                isset($data['unit_cost']) ? (float) $data['unit_cost'] : null,
                $data['notes'] ?? null,
                $request->user(),
            );
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Pemakaian sparepart dicatat ke {$workOrder->work_order_number}.");
    }

    public function completeWorkOrder(Request $request, MaintenanceWorkOrder $workOrder, WorkOrderService $workOrders): RedirectResponse
    {
        Gate::authorize('executeWorkOrder', $workOrder);

        $data = $request->validate([
            'labor_cost' => ['nullable', 'numeric', 'min:0'],
            'odometer_at_service' => ['nullable', 'numeric', 'min:0'],
            'downtime_minutes' => ['nullable', 'integer', 'min:0'],
            'result_notes' => ['required', 'string', 'max:2000'],
        ]);

        try {
            $workOrders->completeWork($workOrder, $data, $request->user());
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Work order {$workOrder->work_order_number} selesai dikerjakan dan menunggu verifikasi kelayakan.");
    }

    public function verifyWorkOrder(Request $request, MaintenanceWorkOrder $workOrder, WorkOrderService $workOrders): RedirectResponse
    {
        Gate::authorize('verifyWorkOrder', $workOrder);

        $data = $request->validate([
            'inspection_passed' => ['required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        try {
            $workOrders->verifyWorkOrder(
                $workOrder,
                (bool) $data['inspection_passed'],
                $data['notes'] ?? null,
                $request->user(),
            );
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Verifikasi work order {$workOrder->work_order_number} tersimpan.");
    }

    public function cancelWorkOrder(Request $request, MaintenanceWorkOrder $workOrder, WorkOrderService $workOrders): RedirectResponse
    {
        Gate::authorize('manageWorkOrder', $workOrder);

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ]);

        try {
            $workOrders->cancel($workOrder, $data['reason'], $request->user());
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Work order {$workOrder->work_order_number} dibatalkan.");
    }

    public function storeSparePart(Request $request, SparePartService $spareParts): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('maintenance.manage-spare-parts'), 403);

        $data = $request->validate([
            'part_code' => ['required', 'string', 'max:40'],
            'name' => ['required', 'string', 'max:150'],
            'unit' => ['required', 'string', 'max:30'],
            'default_unit_cost' => ['required', 'numeric', 'min:0'],
        ]);

        try {
            $part = $spareParts->create($data, $user);
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Sparepart {$part->part_code} ({$part->name}) berhasil ditambahkan.");
    }
}
