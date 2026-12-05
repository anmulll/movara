<?php

use App\Modules\Audit\Http\Controllers\AuditLogController;
use App\Modules\Identity\Http\Controllers\RbacController;
use App\Modules\Monitoring\Http\Controllers\MonitoringController;
use App\Modules\Pricing\Http\Controllers\PricingController;
use App\Modules\Reservation\Http\Controllers\ReservationController;
use App\Modules\Risk\Http\Controllers\RiskController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', function () {
        return Inertia::render('dashboard');
    })->name('dashboard');

    Route::get('reservations', [ReservationController::class, 'index'])->name('reservations.index');
    Route::get('reservations/create', [ReservationController::class, 'create'])->name('reservations.create');
    Route::post('reservations', [ReservationController::class, 'store'])->name('reservations.store');
    Route::post('reservations/{reservation}/cancel', [ReservationController::class, 'cancel'])->name('reservations.cancel');
    Route::post('reservations/{reservation}/reschedule', [ReservationController::class, 'requestReschedule'])->name('reservations.reschedule');
    Route::post('reservations/changes/{change}/decide', [ReservationController::class, 'decideReschedule'])->name('reservations.changes.decide');

    Route::get('pricing', [PricingController::class, 'index'])->name('pricing.index');

    Route::get('risk', [RiskController::class, 'index'])->name('risk.index');
    Route::post('risk/{assessment}/review', [RiskController::class, 'review'])->name('risk.review');

    Route::get('monitoring', [MonitoringController::class, 'index'])->name('monitoring.index');
    Route::post('monitoring/devices', [MonitoringController::class, 'storeDevice'])->name('monitoring.devices.store');
    Route::post('monitoring/devices/{device}/status', [MonitoringController::class, 'updateDeviceStatus'])->name('monitoring.devices.status');
    Route::post('monitoring/geofences', [MonitoringController::class, 'storeGeofence'])->name('monitoring.geofences.store');
    Route::post('monitoring/geofences/{geofence}/toggle', [MonitoringController::class, 'toggleGeofence'])->name('monitoring.geofences.toggle');
    Route::post('monitoring/simulate', [MonitoringController::class, 'simulatePayload'])->name('monitoring.simulate');

    Route::get('admin/rbac', [RbacController::class, 'index'])->name('rbac.index');
    Route::post('admin/rbac/users/{user}', [RbacController::class, 'updateUserAccess'])->name('rbac.users.update');

    Route::get('audit-logs', [AuditLogController::class, 'index'])->name('audit.index');
});

Route::post('api/monitoring/gps/ingest', [MonitoringController::class, 'ingestWebhook'])
    ->withoutMiddleware([\Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class])
    ->name('monitoring.gps.ingest');

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
