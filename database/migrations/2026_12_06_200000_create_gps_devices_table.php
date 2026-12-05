<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gps_devices', function (Blueprint $table) {
            $table->id();
            $table->string('provider_code', 40);
            $table->string('device_uid', 100);
            // vehicle_id: FK ke vehicles ditambah setelah modul Fleet (Yusuf) tersedia.
            $table->unsignedBigInteger('vehicle_id');
            $table->foreignId('branch_id')->constrained('branches');
            $table->string('status', 30)->default('active'); // active | inactive | quarantined
            $table->boolean('is_simulated')->default(false);
            $table->dateTime('last_seen_at')->nullable();
            $table->json('metadata_json')->nullable();
            $table->timestamps();

            $table->unique(['provider_code', 'device_uid'], 'gps_devices_provider_uid_uq');
            $table->index(['vehicle_id', 'status'], 'gps_devices_vehicle_status_idx');
            $table->index(['branch_id', 'status'], 'gps_devices_branch_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gps_devices');
    }
};
