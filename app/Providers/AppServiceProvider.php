<?php

namespace App\Providers;

use App\Modules\Audit\Listeners\LogAuthenticationActivity;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Reservation\Policies\ReservationPolicy;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use App\Modules\Reservation\Support\UnintegratedCustomerEligibility;
use App\Modules\Reservation\Support\UnintegratedVehicleEligibility;
use App\Shared\Support\Contracts\CustomerEligibility;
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
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::policy(Reservation::class, ReservationPolicy::class);
        Event::listen(Login::class, [LogAuthenticationActivity::class, 'handleLogin']);
        Event::listen(Logout::class, [LogAuthenticationActivity::class, 'handleLogout']);
    }
}
