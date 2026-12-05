<?php

use App\Modules\Rental\Http\Controllers\RentalController;
use Illuminate\Support\Facades\Route;

// Modul Rental (PR-004) — owner: Yusuf.
Route::middleware(['auth'])->group(function () {
    Route::get('rentals', [RentalController::class, 'index'])->name('rentals.index');
    Route::get('rentals/photos/{media}', [RentalController::class, 'photo'])->name('rentals.photo');
    Route::get('rentals/{rental}', [RentalController::class, 'show'])->name('rentals.show');

    Route::get('reservations/{reservation}/pickup', [RentalController::class, 'pickupForm'])->name('rentals.pickup.create');
    Route::post('reservations/{reservation}/pickup', [RentalController::class, 'pickup'])->name('rentals.pickup.store');

    Route::get('rentals/{rental}/return', [RentalController::class, 'returnForm'])->name('rentals.return.create');
    Route::post('rentals/{rental}/return', [RentalController::class, 'storeReturn'])->name('rentals.return.store');
    Route::post('rentals/{rental}/complete', [RentalController::class, 'complete'])->name('rentals.complete');

    Route::get('fleet/vehicles/{vehicle}/rentals', [RentalController::class, 'vehicleHistory'])->name('fleet.vehicles.rentals');
});
