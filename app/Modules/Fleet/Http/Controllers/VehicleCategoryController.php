<?php

namespace App\Modules\Fleet\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Fleet\Http\Requests\VehicleCategoryRequest;
use App\Modules\Fleet\Models\VehicleCategory;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class VehicleCategoryController extends Controller
{
    public function index(): Response
    {
        Gate::authorize('viewAny', VehicleCategory::class);

        return Inertia::render('fleet/categories/index', [
            'categories' => VehicleCategory::query()->withCount('vehicles')->orderBy('name')->get(),
            'can' => ['manage' => Gate::allows('create', VehicleCategory::class)],
        ]);
    }

    public function store(VehicleCategoryRequest $request, AuditLogger $audit): RedirectResponse
    {
        $category = VehicleCategory::create($request->validated());

        $audit->record('fleet.category.create', 'fleet', $category, new: $request->validated(), userId: $request->user()->id);

        return back()->with('success', 'Kategori berhasil ditambahkan.');
    }

    public function update(VehicleCategoryRequest $request, VehicleCategory $category, AuditLogger $audit): RedirectResponse
    {
        $old = $category->only(array_keys($request->validated()));
        $category->update($request->validated());

        $audit->record('fleet.category.update', 'fleet', $category, old: $old, new: $request->validated(), userId: $request->user()->id);

        return back()->with('success', 'Kategori berhasil diperbarui.');
    }

    public function destroy(Request $request, VehicleCategory $category, AuditLogger $audit): RedirectResponse
    {
        if (! Gate::allows('delete', $category)) {
            return back()->withErrors(['category' => 'Kategori tidak dapat dihapus karena masih dipakai kendaraan atau Anda tidak memiliki akses.']);
        }

        $category->delete();

        $audit->record('fleet.category.delete', 'fleet', $category, old: $category->only(['code', 'name']), userId: $request->user()->id);

        return back()->with('success', 'Kategori berhasil dihapus.');
    }
}
