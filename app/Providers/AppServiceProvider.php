<?php

namespace App\Providers;

use App\Modules\Fleet\Listeners\SyncVehicleStatusFromMaintenance;
use App\Modules\Maintenance\Events\MaintenanceScheduleDue;
use App\Modules\Maintenance\Events\MaintenanceWorkOrderStatusChanged;
use App\Modules\Monitoring\Events\GeofenceEventDetected;
use App\Modules\Notification\Listeners\SendOperationalNotifications;
use App\Modules\Audit\Listeners\LogAuthenticationActivity;
use App\Modules\Billing\Gateways\DokuCheckoutGateway;
use App\Modules\Billing\Gateways\PaymentGateway;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;
use App\Modules\Billing\Models\Refund;
use App\Modules\Billing\Policies\InvoicePolicy;
use App\Modules\Billing\Policies\PaymentPolicy;
use App\Modules\Billing\Policies\RefundPolicy;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Fleet\Policies\VehicleCategoryPolicy;
use App\Modules\Fleet\Policies\VehiclePolicy;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerDocument;
use App\Modules\Identity\Policies\CustomerDocumentPolicy;
use App\Modules\Identity\Policies\CustomerPolicy;
use App\Modules\Intelligence\Support\DatabaseBiMetricsSource;
use App\Modules\Maintenance\Console\CheckDueMaintenanceCommand;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Policies\MaintenancePolicy;
use App\Modules\Maintenance\Services\MaintenanceBlockService;
use App\Modules\Maintenance\Services\MaintenanceVehicleEligibility;
use App\Modules\Monitoring\Models\Geofence;
use App\Modules\Monitoring\Models\GpsDevice;
use App\Modules\Monitoring\Policies\MonitoringPolicy;
use App\Modules\Notification\Models\Notification;
use App\Modules\Notification\Policies\NotificationPolicy;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Rental\Policies\RentalTransactionPolicy;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Policies\ReservationPolicy;
use App\Modules\Identity\Services\CustomerEligibilityService;
use App\Modules\Reservation\Services\CompositeVehicleEligibility;
use App\Modules\Risk\Support\DatabaseRiskSignals;
use App\Shared\Support\Contracts\BiMetricsSource;
use App\Shared\Support\Contracts\CustomerEligibility;
use App\Shared\Support\Contracts\MaintenanceBlockChecker;
use App\Shared\Support\Contracts\RiskSignals;
use App\Shared\Support\Contracts\VehicleEligibility;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(MaintenanceBlockChecker::class, MaintenanceBlockService::class);
        $this->app->bind(VehicleEligibility::class, CompositeVehicleEligibility::class);
        $this->app->bind(CustomerEligibility::class, CustomerEligibilityService::class);
        $this->app->bind(RiskSignals::class, DatabaseRiskSignals::class);
        $this->app->bind(BiMetricsSource::class, DatabaseBiMetricsSource::class);
        $this->app->bind(PaymentGateway::class, DokuCheckoutGateway::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::policy(Reservation::class, ReservationPolicy::class);
        Gate::policy(Customer::class, CustomerPolicy::class);
        Gate::policy(CustomerDocument::class, CustomerDocumentPolicy::class);
        Gate::policy(Notification::class, NotificationPolicy::class);
        Gate::policy(Invoice::class, InvoicePolicy::class);
        Gate::policy(Payment::class, PaymentPolicy::class);
        Gate::policy(Refund::class, RefundPolicy::class);
        Gate::policy(Vehicle::class, VehiclePolicy::class);
        Gate::policy(VehicleCategory::class, VehicleCategoryPolicy::class);
        Gate::policy(RentalTransaction::class, RentalTransactionPolicy::class);
        Gate::policy(MaintenanceSchedule::class, MaintenancePolicy::class);
        Gate::policy(MaintenanceWorkOrder::class, MaintenancePolicy::class);
        Gate::policy(GpsDevice::class, MonitoringPolicy::class);
        Gate::policy(Geofence::class, MonitoringPolicy::class);

        if ($this->app->runningInConsole()) {
            $this->commands([
                CheckDueMaintenanceCommand::class,
            ]);
        }
        Event::listen(Login::class, [LogAuthenticationActivity::class, 'handleLogin']);
        Event::listen(Logout::class, [LogAuthenticationActivity::class, 'handleLogout']);
        Event::listen(MaintenanceWorkOrderStatusChanged::class, SyncVehicleStatusFromMaintenance::class); // PR-002 3.3
        Event::listen(MaintenanceScheduleDue::class, [SendOperationalNotifications::class, 'handleMaintenanceDue']);
        Event::listen(GeofenceEventDetected::class, [SendOperationalNotifications::class, 'handleGeofenceDetected']);
    }
}
