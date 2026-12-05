<?php

namespace App\Providers;

use App\Modules\Audit\Listeners\LogAuthenticationActivity;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Fleet\Models\VehicleCategory;
use App\Modules\Fleet\Policies\VehicleCategoryPolicy;
use App\Modules\Fleet\Policies\VehiclePolicy;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Policies\ReservationPolicy;
use App\Modules\Reservation\Support\UnintegratedCustomerEligibility;
use App\Modules\Reservation\Support\UnintegratedVehicleEligibility;
use App\Modules\Risk\Support\UnintegratedRiskSignals;
use App\Shared\Support\Contracts\CustomerEligibility;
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
        Gate::policy(Vehicle::class, VehiclePolicy::class);
        Gate::policy(VehicleCategory::class, VehicleCategoryPolicy::class);
        Event::listen(Login::class, [LogAuthenticationActivity::class, 'handleLogin']);
        Event::listen(Logout::class, [LogAuthenticationActivity::class, 'handleLogout']);
    }
}
