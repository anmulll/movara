<?php

use App\Modules\Intelligence\Http\Controllers\BiController;
use App\Modules\Intelligence\Http\Controllers\DssController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', function () {
        return Inertia::render('dashboard');
    })->name('dashboard');

    Route::get('bi', [BiController::class, 'index'])->name('bi.index');
    Route::get('dss', [DssController::class, 'index'])->name('dss.index');
    Route::post('dss/run', [DssController::class, 'store'])->name('dss.run');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
