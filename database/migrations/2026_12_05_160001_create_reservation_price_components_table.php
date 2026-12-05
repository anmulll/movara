<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reservation_price_components', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reservation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('pricing_rule_set_id')->constrained('pricing_rule_sets');
            $table->string('component_code', 50);
            $table->decimal('base_amount', 14, 2);
            $table->decimal('multiplier', 10, 4)->default(1);
            $table->decimal('quantity', 10, 2)->default(1);
            $table->decimal('amount', 14, 2);
            $table->json('metadata_json')->nullable();
            $table->timestamps();
            $table->index(['reservation_id', 'component_code']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reservation_price_components');
    }
};
