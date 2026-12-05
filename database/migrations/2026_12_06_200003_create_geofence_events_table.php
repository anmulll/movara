<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('geofence_events', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('vehicle_id');
            $table->foreignId('branch_id')->constrained('branches');
            $table->foreignId('geofence_id')->constrained('geofences')->cascadeOnDelete();
            $table->foreignId('vehicle_location_id')->constrained('vehicle_locations')->cascadeOnDelete();
            $table->string('event_type', 20); // entered | exited
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 10, 7);
            $table->dateTime('detected_at');
            $table->boolean('is_simulated')->default(false);
            $table->timestamps();

            $table->index(['vehicle_id', 'geofence_id', 'detected_at'], 'gf_events_vehicle_gf_ts_idx');
            $table->index(['branch_id', 'detected_at'], 'gf_events_branch_ts_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('geofence_events');
    }
};
