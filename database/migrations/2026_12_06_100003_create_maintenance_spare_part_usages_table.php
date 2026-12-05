<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('maintenance_spare_part_usages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('work_order_id')
                ->constrained('maintenance_work_orders')
                ->cascadeOnDelete();
            $table->foreignId('spare_part_id')
                ->constrained('spare_parts')
                ->restrictOnDelete();
            $table->decimal('quantity', 10, 2);
            $table->decimal('unit_cost', 14, 2);
            $table->decimal('total_cost', 14, 2);
            $table->string('notes', 255)->nullable();
            $table->timestamps();

            $table->index(['work_order_id', 'spare_part_id'], 'mnt_usage_wo_part_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('maintenance_spare_part_usages');
    }
};
