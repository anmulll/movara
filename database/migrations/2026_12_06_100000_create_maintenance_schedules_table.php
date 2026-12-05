<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('maintenance_schedules', function (Blueprint $table) {
            $table->id();
            // vehicle_id: FK ke vehicles ditambah lewat migration terpisah setelah modul Fleet (Yusuf) tersedia.
            $table->unsignedBigInteger('vehicle_id');
            $table->foreignId('branch_id')->constrained('branches');
            $table->string('maintenance_type', 100);
            $table->unsignedInteger('interval_days')->nullable();
            $table->decimal('interval_km', 10, 1)->nullable();
            $table->dateTime('last_service_at')->nullable();
            $table->decimal('last_service_odometer_km', 10, 1)->nullable();
            $table->dateTime('due_date')->nullable();
            $table->decimal('due_odometer_km', 10, 1)->nullable();
            $table->decimal('last_known_odometer_km', 10, 1)->nullable();
            $table->string('status', 30)->default('scheduled');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['vehicle_id', 'status', 'due_date', 'due_odometer_km'], 'mnt_sched_vehicle_due_idx');
            $table->index(['branch_id', 'status'], 'mnt_sched_branch_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('maintenance_schedules');
    }
};
