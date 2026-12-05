<?php

use App\Modules\Audit\Http\Controllers\AuditLogController;
use App\Modules\Identity\Http\Controllers\RbacController;
use App\Modules\Maintenance\Http\Controllers\MaintenanceController;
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

    Route::get('maintenance', [MaintenanceController::class, 'index'])->name('maintenance.index');
    Route::post('maintenance/schedules', [MaintenanceController::class, 'storeSchedule'])->name('maintenance.schedules.store');
    Route::post('maintenance/schedules/sync-odometer', [MaintenanceController::class, 'syncOdometer'])->name('maintenance.schedules.sync-odometer');
    Route::post('maintenance/schedules/{schedule}/cancel', [MaintenanceController::class, 'cancelSchedule'])->name('maintenance.schedules.cancel');
    Route::post('maintenance/work-orders', [MaintenanceController::class, 'storeWorkOrder'])->name('maintenance.work-orders.store');
    Route::post('maintenance/work-orders/{workOrder}/assign', [MaintenanceController::class, 'assignTechnician'])->name('maintenance.work-orders.assign');
    Route::post('maintenance/work-orders/{workOrder}/start', [MaintenanceController::class, 'startWorkOrder'])->name('maintenance.work-orders.start');
    Route::post('maintenance/work-orders/{workOrder}/spare-parts', [MaintenanceController::class, 'addSparePartUsage'])->name('maintenance.work-orders.spare-parts.store');
    Route::post('maintenance/work-orders/{workOrder}/complete', [MaintenanceController::class, 'completeWorkOrder'])->name('maintenance.work-orders.complete');
    Route::post('maintenance/work-orders/{workOrder}/verify', [MaintenanceController::class, 'verifyWorkOrder'])->name('maintenance.work-orders.verify');
    Route::post('maintenance/work-orders/{workOrder}/cancel', [MaintenanceController::class, 'cancelWorkOrder'])->name('maintenance.work-orders.cancel');
    Route::post('maintenance/spare-parts', [MaintenanceController::class, 'storeSparePart'])->name('maintenance.spare-parts.store');

    Route::get('admin/rbac', [RbacController::class, 'index'])->name('rbac.index');
    Route::post('admin/rbac/users/{user}', [RbacController::class, 'updateUserAccess'])->name('rbac.users.update');

    Route::get('audit-logs', [AuditLogController::class, 'index'])->name('audit.index');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
