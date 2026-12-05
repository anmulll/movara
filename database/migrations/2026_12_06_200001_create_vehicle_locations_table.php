<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vehicle_locations', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('vehicle_id');
            $table->foreignId('gps_device_id')->constrained('gps_devices')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained('branches');
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 10, 7);
            $table->decimal('speed', 6, 2)->nullable();
            $table->decimal('heading', 5, 2)->nullable();
            $table->dateTime('source_timestamp');
            $table->dateTime('received_at');
            $table->boolean('is_simulated')->default(false);
            $table->char('payload_hash', 64)->nullable();
            $table->timestamps();

            $table->index(['vehicle_id', 'source_timestamp'], 'vloc_vehicle_source_ts_idx');
            $table->index(['branch_id', 'source_timestamp'], 'vloc_branch_source_ts_idx');
            $table->unique(['gps_device_id', 'payload_hash'], 'vloc_device_payload_hash_uq');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicle_locations');
    }
};
