<?php

namespace App\Providers;

use App\Modules\Audit\Listeners\LogAuthenticationActivity;
use App\Modules\Monitoring\Models\Geofence;
use App\Modules\Monitoring\Models\GpsDevice;
use App\Modules\Monitoring\Policies\MonitoringPolicy;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Policies\ReservationPolicy;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use App\Modules\Reservation\Support\UnintegratedCustomerEligibility;
use App\Modules\Reservation\Support\UnintegratedVehicleEligibility;
use App\Modules\Risk\Support\UnintegratedRiskSignals;
use App\Shared\Support\Contracts\CustomerEligibility;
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
        // PLACEHOLDER binding sampai modul Fleet/Customer terintegrasi (decision log D-12).
        $this->app->bind(VehicleEligibility::class, UnintegratedVehicleEligibility::class);
        $this->app->bind(CustomerEligibility::class, UnintegratedCustomerEligibility::class);
        $this->app->bind(RiskSignals::class, UnintegratedRiskSignals::class); // D-18
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::policy(Reservation::class, ReservationPolicy::class);
        Gate::policy(GpsDevice::class, MonitoringPolicy::class);
        Gate::policy(Geofence::class, MonitoringPolicy::class);
        Event::listen(Login::class, [LogAuthenticationActivity::class, 'handleLogin']);
        Event::listen(Logout::class, [LogAuthenticationActivity::class, 'handleLogout']);
    }
}
