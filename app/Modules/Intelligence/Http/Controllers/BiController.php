<?php

namespace App\Modules\Intelligence\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Branches\Models\Branch;
use App\Modules\Intelligence\Services\BiDashboardService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BiController extends Controller
{
    public function index(Request $request, BiDashboardService $bi): Response
    {
        $user = $request->user();
        $start = $request->filled('start') ? Carbon::parse($request->input('start')) : now()->startOfMonth();
        $end = $request->filled('end') ? Carbon::parse($request->input('end')) : now()->endOfMonth();
        $branchId = $request->filled('branch_id') ? (int) $request->input('branch_id') : null;

        $dashboard = $bi->build($user, $start, $end, $branchId);

        $allowed = $user->accessibleBranchIds();
        $branches = Branch::query()
            ->where('is_active', true)
            ->when($allowed !== null, fn ($q) => $q->whereIn('id', $allowed))
            ->orderBy('name')
            ->get(['id', 'code', 'name']);

        return Inertia::render('bi/index', [
            'dashboard' => $dashboard,
            'branches' => $branches,
            'filters' => [
                'start' => $start->toDateString(),
                'end' => $end->toDateString(),
                'branch_id' => $branchId ? (string) $branchId : '',
            ],
        ]);
    }
}
