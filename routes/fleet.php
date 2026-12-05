<?php

use App\Modules\Fleet\Http\Controllers\VehicleCategoryController;
use App\Modules\Fleet\Http\Controllers\VehicleController;
use Illuminate\Support\Facades\Route;

// Modul Fleet (PR-002) — owner: Yusuf.
Route::middleware(['auth'])->prefix('fleet')->name('fleet.')->group(function () {
    Route::patch('vehicles/{vehicle}/status', [VehicleController::class, 'changeStatus'])->name('vehicles.status');
    Route::resource('vehicles', VehicleController::class);

    Route::resource('categories', VehicleCategoryController::class)
        ->only(['index', 'store', 'update', 'destroy'])
        ->parameters(['categories' => 'category']);
});
