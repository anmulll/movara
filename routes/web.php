<?php

use App\Http\Controllers\CatalogController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ReportExportController;
use App\Modules\Audit\Http\Controllers\AuditLogController;
use App\Modules\Billing\Http\Controllers\BillingController;
use App\Modules\Billing\Http\Controllers\DokuWebhookController;
use App\Modules\Billing\Http\Controllers\RefundController;
use App\Modules\Fleet\Http\Controllers\FleetTimelineController;
use App\Modules\Identity\Http\Controllers\CustomerAdminController;
use App\Modules\Identity\Http\Controllers\CustomerPortalController;
use App\Modules\Identity\Http\Controllers\RbacController;
use App\Modules\Intelligence\Http\Controllers\BiController;
use App\Modules\Intelligence\Http\Controllers\DssController;
use App\Modules\Maintenance\Http\Controllers\MaintenanceController;
use App\Modules\Maintenance\Http\Controllers\PredictiveMaintenanceController;
use App\Modules\Monitoring\Http\Controllers\MonitoringController;
use App\Modules\Notification\Http\Controllers\NotificationController;
use App\Modules\Pricing\Http\Controllers\PricingController;
use App\Modules\Pricing\Http\Controllers\PromoVoucherController;
use App\Modules\Reservation\Http\Controllers\ReservationController;
use App\Modules\Risk\Http\Controllers\RiskController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::post('webhooks/doku/notification', [DokuWebhookController::class, 'handle'])
    ->name('webhooks.doku.notification');

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::get('catalog', CatalogController::class)->name('catalog.index');
    Route::post('catalog/promo/validate', [PromoVoucherController::class, 'validateCode'])->name('catalog.promo.validate');
    Route::get('catalog/{vehicle}', [CatalogController::class, 'show'])->name('catalog.show');
    Route::get('fleet/timeline', FleetTimelineController::class)->name('fleet.timeline');

    Route::get('reservations', [ReservationController::class, 'index'])->name('reservations.index');
    Route::get('reservations/create', [ReservationController::class, 'create'])->name('reservations.create');
    Route::post('reservations', [ReservationController::class, 'store'])->name('reservations.store');
    Route::post('reservations/{reservation}/cancel', [ReservationController::class, 'cancel'])->name('reservations.cancel');
    Route::post('reservations/{reservation}/reschedule', [ReservationController::class, 'requestReschedule'])->name('reservations.reschedule');
    Route::post('reservations/changes/{change}/decide', [ReservationController::class, 'decideReschedule'])->name('reservations.changes.decide');
    Route::post('reservations/{reservation}/invoice', [BillingController::class, 'createFromReservation'])->name('reservations.invoice.store');

    Route::get('billing/invoices', [BillingController::class, 'index'])->name('billing.invoices.index');
    Route::get('billing/invoices/export', [ReportExportController::class, 'invoices'])->name('billing.invoices.export');
    Route::get('billing/invoices/{invoice}', [BillingController::class, 'show'])->name('billing.invoices.show');
    Route::post('billing/invoices/{invoice}/payments', [BillingController::class, 'createPayment'])->name('billing.invoices.payments.store');
    Route::post('billing/payments/{payment}/reconcile', [BillingController::class, 'reconcilePayment'])->name('billing.payments.reconcile');
    Route::post('billing/payments/{payment}/refunds', [RefundController::class, 'store'])->name('billing.payments.refunds.store');
    Route::post('billing/refunds/{refund}/approve', [RefundController::class, 'approve'])->name('billing.refunds.approve');
    Route::post('billing/refunds/{refund}/reject', [RefundController::class, 'reject'])->name('billing.refunds.reject');
    Route::get('billing/payments/return', [BillingController::class, 'paymentReturn'])->name('billing.payments.return');

    Route::get('pricing', [PricingController::class, 'index'])->name('pricing.index');
    Route::post('pricing/rules', [PricingController::class, 'storeRule'])->name('pricing.rules.store');
    Route::post('pricing/rules/{ruleSet}/approve', [PricingController::class, 'approveRule'])->name('pricing.rules.approve');
    Route::post('pricing/vouchers', [PromoVoucherController::class, 'store'])->name('pricing.vouchers.store');
    Route::post('pricing/vouchers/{voucher}/toggle', [PromoVoucherController::class, 'toggle'])->name('pricing.vouchers.toggle');

    Route::get('risk', [RiskController::class, 'index'])->name('risk.index');
    Route::post('risk/simulate', [RiskController::class, 'simulate'])->name('risk.simulate');
    Route::post('risk/{assessment}/review', [RiskController::class, 'review'])->name('risk.review');
    Route::post('risk/rules/{ruleSet}/approve', [RiskController::class, 'approveRule'])->name('risk.rules.approve');

    Route::get('bi', [BiController::class, 'index'])->name('bi.index');
    Route::get('bi/export', [ReportExportController::class, 'bi'])->name('bi.export');
    Route::get('dss', [DssController::class, 'index'])->name('dss.index');
    Route::post('dss/run', [DssController::class, 'store'])->name('dss.run');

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

    Route::get('predictive-maintenance', [PredictiveMaintenanceController::class, 'index'])->name('predictive-maintenance.index');
    Route::post('predictive-maintenance/generate', [PredictiveMaintenanceController::class, 'generate'])->name('predictive-maintenance.generate');
    Route::post('predictive-maintenance/{prediction}/schedule', [PredictiveMaintenanceController::class, 'schedule'])->name('predictive-maintenance.schedule');
    Route::post('predictive-maintenance/{prediction}/dismiss', [PredictiveMaintenanceController::class, 'dismiss'])->name('predictive-maintenance.dismiss');

    Route::get('monitoring', [MonitoringController::class, 'index'])->name('monitoring.index');
    Route::post('monitoring/devices', [MonitoringController::class, 'storeDevice'])->name('monitoring.devices.store');
    Route::post('monitoring/devices/{device}/status', [MonitoringController::class, 'updateDeviceStatus'])->name('monitoring.devices.status');
    Route::post('monitoring/geofences', [MonitoringController::class, 'storeGeofence'])->name('monitoring.geofences.store');
    Route::post('monitoring/geofences/{geofence}/toggle', [MonitoringController::class, 'toggleGeofence'])->name('monitoring.geofences.toggle');
    Route::post('monitoring/simulate', [MonitoringController::class, 'simulatePayload'])->name('monitoring.simulate');

    Route::get('admin/rbac', [RbacController::class, 'index'])->name('rbac.index');
    Route::post('admin/rbac/users/{user}', [RbacController::class, 'updateUserAccess'])->name('rbac.users.update');

    Route::get('audit-logs', [AuditLogController::class, 'index'])->name('audit.index');
    Route::get('audit-logs/export', [ReportExportController::class, 'audit'])->name('audit.export');

    Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('notifications/read-all', [NotificationController::class, 'markAllAsRead'])->name('notifications.read-all');
    Route::post('notifications/{notification}/read', [NotificationController::class, 'markAsRead'])->name('notifications.read');

    Route::get('customer/profile', [CustomerPortalController::class, 'show'])->name('customer.profile.show');
    Route::patch('customer/profile', [CustomerPortalController::class, 'updateProfile'])->name('customer.profile.update');
    Route::post('customer/documents', [CustomerPortalController::class, 'uploadDocument'])->name('customer.documents.store');
    Route::get('customer/documents/{document}/download', [CustomerPortalController::class, 'downloadDocument'])->name('customer.documents.download');
    Route::post('customer/reviews', [CustomerPortalController::class, 'submitReview'])->name('customer.reviews.store');

    Route::get('admin/customers', [CustomerAdminController::class, 'index'])->name('admin.customers.index');
    Route::post('admin/customer-documents/{document}/verify', [CustomerAdminController::class, 'verifyDocument'])->name('admin.customer-documents.verify');
    Route::post('admin/customers/{customer}/membership', [CustomerAdminController::class, 'assignMembership'])->name('admin.customers.membership');
    Route::post('admin/customers/{customer}/status', [CustomerAdminController::class, 'updateStatus'])->name('admin.customers.status');
});

Route::post('api/monitoring/gps/ingest', [MonitoringController::class, 'ingestWebhook'])
    ->withoutMiddleware([\Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class])
    ->name('monitoring.gps.ingest');

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
require __DIR__.'/fleet.php';
require __DIR__.'/rental.php';
