<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('maintenance_predictions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vehicle_id')->constrained('vehicles')->restrictOnDelete();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->string('model_version', 50)->default('rule_baseline_v1');
            $table->string('predicted_risk', 20)->index(); // LOW, MEDIUM, HIGH, CRITICAL
            $table->unsignedSmallInteger('risk_score');
            $table->string('recommended_action');
            $table->date('recommended_due_date')->nullable();
            $table->json('input_snapshot_json');
            $table->string('status', 20)->default('pending')->index(); // pending, scheduled, dismissed
            $table->foreignId('followed_up_schedule_id')->nullable()->constrained('maintenance_schedules')->nullOnDelete();
            $table->foreignId('generated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('generated_at');
            $table->timestamps();

            $table->index(['vehicle_id', 'generated_at'], 'mnt_pred_vehicle_gen_idx');
            $table->index(['branch_id', 'status'], 'mnt_pred_branch_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('maintenance_predictions');
    }
};
