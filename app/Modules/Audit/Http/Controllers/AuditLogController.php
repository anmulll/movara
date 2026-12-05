<?php

namespace App\Modules\Audit\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Audit\Models\AuditLog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->can('audit.view'), 403);

        $module = $request->string('module')->toString();
        $action = $request->string('action')->toString();

        $logs = AuditLog::query()
            ->when($module !== '', fn ($q) => $q->where('module', $module))
            ->when($action !== '', fn ($q) => $q->where('action', 'like', "%{$action}%"))
            ->latest('id')
            ->limit(100)
            ->get();

        $userNames = User::query()
            ->whereIn('id', $logs->pluck('user_id')->filter()->unique())
            ->pluck('name', 'id');

        return Inertia::render('audit/index', [
            'logs' => $logs->map(fn (AuditLog $l) => [
                'id' => $l->id,
                'user_name' => $l->user_id ? ($userNames->get($l->user_id) ?? "User #{$l->user_id}") : 'System',
                'action' => $l->action,
                'module' => $l->module,
                'record_id' => $l->record_id,
                'old_values' => $l->old_values,
                'new_values' => $l->new_values,
                'ip_address' => $l->ip_address,
                'created_at' => $l->created_at?->format('Y-m-d H:i:s'),
            ]),
            'modules' => AuditLog::query()->whereNotNull('module')->distinct()->orderBy('module')->pluck('module'),
            'filters' => [
                'module' => $module,
                'action' => $action,
            ],
        ]);
    }
}
