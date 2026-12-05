<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('risk_assessment_factors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('risk_assessment_id')->constrained()->cascadeOnDelete();
            $table->string('factor_code', 50);
            $table->decimal('weight', 5, 2);
            $table->json('raw_value_json')->nullable();
            $table->decimal('normalized_score', 6, 2);
            $table->decimal('weighted_score', 6, 2);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('risk_assessment_factors');
    }
};
