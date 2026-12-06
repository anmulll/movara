<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoice_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained('invoices')->cascadeOnDelete();
            $table->string('source_type', 50);
            $table->unsignedBigInteger('source_id')->nullable();
            $table->string('description', 255);
            $table->decimal('quantity', 10, 2)->default(1);
            $table->decimal('unit_amount', 14, 2);
            $table->decimal('line_total', 14, 2);
            $table->timestamps();

            $table->index(['source_type', 'source_id'], 'invoice_items_source_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_items');
    }
};
