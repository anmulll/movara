<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('maintenance_work_orders', function (Blueprint $table) {
            $table->id();
            $table->string('work_order_number', 40)->unique();
            // vehicle_id: FK ke vehicles ditambah setelah modul Fleet (Yusuf) tersedia.
            $table->unsignedBigInteger('vehicle_id');
            $table->foreignId('branch_id')->constrained('branches');
            $table->foreignId('maintenance_schedule_id')
                ->nullable()
                ->constrained('maintenance_schedules')
                ->nullOnDelete();
            $table->string('maintenance_type', 30); // preventive | corrective
            $table->string('source_type', 40)->default('manual'); // schedule | damage_report | inspection_failed | predictive | manual
            $table->unsignedBigInteger('source_reference_id')->nullable();
            $table->string('title', 150);
            $table->text('description')->nullable();
            $table->string('priority', 20)->default('medium'); // low | medium | high | critical
            $table->string('status', 30)->default('open'); // open | in_progress | completed | verified | cancelled
            $table->foreignId('assigned_technician_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('opened_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('opened_at');
            $table->dateTime('started_at')->nullable();
            $table->dateTime('completed_at')->nullable();
            $table->dateTime('verified_at')->nullable();
            $table->decimal('odometer_at_service', 10, 1)->nullable();
            $table->decimal('labor_cost', 14, 2)->default(0);
            $table->decimal('parts_cost', 14, 2)->default(0);
            $table->decimal('total_cost', 14, 2)->default(0);
            $table->unsignedInteger('downtime_minutes')->nullable();
            $table->boolean('inspection_passed')->nullable();
            $table->text('result_notes')->nullable();
            $table->timestamps();

            $table->index(['vehicle_id', 'status', 'opened_at'], 'mnt_wo_vehicle_status_idx');
            $table->index(['assigned_technician_id', 'status'], 'mnt_wo_tech_status_idx');
            $table->index(['branch_id', 'status'], 'mnt_wo_branch_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('maintenance_work_orders');
    }
};
