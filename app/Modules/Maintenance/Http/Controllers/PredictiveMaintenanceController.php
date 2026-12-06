<?php

namespace App\Modules\Maintenance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Maintenance\Exceptions\MaintenanceException;
use App\Modules\Maintenance\Models\MaintenancePrediction;
use App\Modules\Maintenance\Services\PredictiveMaintenanceService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PredictiveMaintenanceController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user->can('maintenance.view'), 403);

        $predictions = MaintenancePrediction::query()
            ->visibleTo($user)
            ->with(['vehicle:id,brand,model,plate_number,year,odometer_km', 'branch:id,code,name'])
            ->latest('generated_at')
            ->limit(50)
            ->get()
            ->map(fn (MaintenancePrediction $p) => [
                'id' => $p->id,
                'vehicle_label' => $p->vehicle
                    ? "{$p->vehicle->brand} {$p->vehicle->model} ({$p->vehicle->plate_number})"
                    : "Vehicle #{$p->vehicle_id}",
                'branch_name' => $p->branch?->name ?? "Cabang #{$p->branch_id}",
                'model_version' => $p->model_version,
                'predicted_risk' => $p->predicted_risk,
                'risk_score' => $p->risk_score,
                'recommended_action' => $p->recommended_action,
                'recommended_due_date' => $p->recommended_due_date?->toDateString(),
                'input_snapshot_json' => $p->input_snapshot_json,
                'status' => $p->status,
                'followed_up_schedule_id' => $p->followed_up_schedule_id,
                'generated_at' => $p->generated_at?->format('Y-m-d H:i'),
            ]);

        return Inertia::render('maintenance/predictive', [
            'predictions' => $predictions,
            'canGenerate' => $user->can('maintenance.manage-schedules') || $user->can('maintenance.execute'),
            'canSchedule' => $user->can('maintenance.manage-schedules'),
        ]);
    }

    public function generate(Request $request, PredictiveMaintenanceService $service): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('maintenance.manage-schedules') || $user->can('maintenance.execute'), 403);

        try {
            $results = $service->evaluateFleet($user);
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Analisis predictive maintenance selesai untuk {$results->count()} kendaraan.");
    }

    public function schedule(Request $request, MaintenancePrediction $prediction, PredictiveMaintenanceService $service): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('maintenance.manage-schedules'), 403);

        try {
            $schedule = $service->scheduleFromPrediction($prediction, $user);
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Jadwal maintenance #{$schedule->id} berhasil dibuat dari prediksi #{$prediction->id}.");
    }

    public function dismiss(Request $request, MaintenancePrediction $prediction, PredictiveMaintenanceService $service): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->can('maintenance.manage-schedules'), 403);

        try {
            $service->dismiss($prediction, $user);
        } catch (MaintenanceException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Prediksi #{$prediction->id} ditandai diabaikan.");
    }
}
