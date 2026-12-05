<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dss_analysis_runs', function (Blueprint $table) {
            $table->id();
            $table->string('analysis_type', 50)->index(); // vehicle_acquisition, fleet_retirement, branch_performance
            $table->date('period_start');
            $table->date('period_end');
            $table->json('filters_json')->nullable();
            $table->json('result_json');
            $table->foreignId('generated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('generated_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dss_analysis_runs');
    }
};