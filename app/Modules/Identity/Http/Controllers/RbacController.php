<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Branches\Models\Branch;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Identity\Support\PermissionMatrix;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RbacController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->can('rbac.manage'), 403);

        $users = User::query()
            ->with(['roles:id,name', 'branches:id,code,name'])
            ->orderBy('id')
            ->limit(100)
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'status' => $u->status ?? 'active',
                'role' => $u->roles->first()?->name ?? '',
                'branch_ids' => $u->branches->pluck('id')->all(),
            ]);

        return Inertia::render('admin/rbac', [
            'users' => $users,
            'roles' => array_map(fn (RoleName $r) => $r->value, RoleName::cases()),
            'roleMatrix' => PermissionMatrix::rolePermissions(),
            'openPermissions' => PermissionMatrix::OPEN_PERMISSIONS,
            'branches' => Branch::query()->orderBy('name')->get(['id', 'code', 'name']),
        ]);
    }

    public function updateUserAccess(Request $request, User $user, AuditLogger $audit): RedirectResponse
    {
        abort_unless($request->user()->can('rbac.manage'), 403);

        $validRoles = array_map(fn (RoleName $r) => $r->value, RoleName::cases());

        $data = $request->validate([
            'role' => ['required', Rule::in($validRoles)],
            'branch_ids' => ['array'],
            'branch_ids.*' => ['integer', 'exists:branches,id'],
        ]);

        $old = [
            'roles' => $user->getRoleNames()->values()->all(),
            'branch_ids' => $user->branches()->pluck('branches.id')->all(),
        ];

        $user->syncRoles([$data['role']]);
        $branchIds = array_values(array_unique($data['branch_ids'] ?? []));
        $sync = [];
        foreach ($branchIds as $idx => $bid) {
            $sync[$bid] = ['is_primary' => $idx === 0];
        }
        $user->branches()->sync($sync);

        $audit->record(
            'rbac.user.update',
            'identity',
            $user,
            old: $old,
            new: ['roles' => [$data['role']], 'branch_ids' => $branchIds],
            userId: $request->user()->id,
        );

        return back()->with('success', "Akses untuk {$user->name} berhasil diperbarui.");
    }
}
