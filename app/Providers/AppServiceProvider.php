<?php

namespace App\Providers;

use App\Modules\Audit\Listeners\LogAuthenticationActivity;
use App\Modules\Maintenance\Console\CheckDueMaintenanceCommand;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Policies\MaintenancePolicy;
use App\Modules\Maintenance\Services\MaintenanceBlockService;
use App\Modules\Maintenance\Services\MaintenanceVehicleEligibility;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Policies\ReservationPolicy;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use App\Modules\Reservation\Support\UnintegratedCustomerEligibility;
use App\Modules\Risk\Support\UnintegratedRiskSignals;
use App\Shared\Support\Contracts\CustomerEligibility;
use App\Shared\Support\Contracts\MaintenanceBlockChecker;
use App\Shared\Support\Contracts\RiskSignals;
use App\Shared\Support\Contracts\VehicleEligibility;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(MaintenanceBlockChecker::class, MaintenanceBlockService::class);
        // VehicleEligibility menegakkan blokir maintenance; status master Fleet (Yusuf) masih placeholder (D-12).
        $this->app->bind(VehicleEligibility::class, MaintenanceVehicleEligibility::class);
        // PLACEHOLDER binding sampai modul Customer terintegrasi (decision log D-12).
        $this->app->bind(CustomerEligibility::class, UnintegratedCustomerEligibility::class);
        $this->app->bind(RiskSignals::class, UnintegratedRiskSignals::class); // D-18
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::policy(Reservation::class, ReservationPolicy::class);
        Gate::policy(MaintenanceSchedule::class, MaintenancePolicy::class);
        Gate::policy(MaintenanceWorkOrder::class, MaintenancePolicy::class);

        if ($this->app->runningInConsole()) {
            $this->commands([
                CheckDueMaintenanceCommand::class,
            ]);
        }

        Event::listen(Login::class, [LogAuthenticationActivity::class, 'handleLogin']);
        Event::listen(Logout::class, [LogAuthenticationActivity::class, 'handleLogout']);
    }
}
