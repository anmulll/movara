<?php

namespace App\Modules\Intelligence\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Branches\Models\Branch;
use App\Modules\Intelligence\Models\DssAnalysisRun;
use App\Modules\Intelligence\Services\DssAnalyzerService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DssController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user->can('dss.view'), 403);

        $allowed = $user->accessibleBranchIds();
        $branches = Branch::query()
            ->where('is_active', true)
            ->when($allowed !== null, fn ($q) => $q->whereIn('id', $allowed))
            ->orderBy('name')
            ->get(['id', 'code', 'name']);

        $runs = DssAnalysisRun::query()
            ->latest('generated_at')
            ->limit(25)
            ->get()
            ->map(fn (DssAnalysisRun $r) => [
                'id' => $r->id,
                'analysis_type' => $r->analysis_type,
                'period_start' => $r->period_start?->toDateString(),
                'period_end' => $r->period_end?->toDateString(),
                'result_json' => $r->result_json,
                'generated_at' => $r->generated_at?->format('Y-m-d H:i'),
            ]);

        return Inertia::render('dss/index', [
            'runs' => $runs,
            'branches' => $branches,
            'analysisTypes' => DssAnalyzerService::TYPES,
        ]);
    }

    public function store(Request $request, DssAnalyzerService $dss): RedirectResponse
    {
        $data = $request->validate([
            'analysis_type' => ['required', 'in:vehicle_acquisition,fleet_retirement,branch_performance'],
            'period_start' => ['required', 'date'],
            'period_end' => ['required', 'date', 'after_or_equal:period_start'],
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
        ]);

        $dss->run(
            $request->user(),
            $data['analysis_type'],
            Carbon::parse($data['period_start']),
            Carbon::parse($data['period_end']),
            isset($data['branch_id']) ? (int) $data['branch_id'] : null,
        );

        return back();
    }
}
