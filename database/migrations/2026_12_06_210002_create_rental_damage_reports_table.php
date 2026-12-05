<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_damage_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rental_transaction_id')->constrained('rental_transactions')->cascadeOnDelete();
            $table->foreignId('rental_inspection_id')->nullable()->constrained('rental_inspections')->nullOnDelete();
            $table->foreignId('vehicle_id')->constrained('vehicles')->restrictOnDelete();
            $table->string('severity', 10);                          // DamageSeverity: minor / major
            $table->string('part', 100)->nullable();                 // bagian kendaraan, mis. "bumper depan"
            $table->text('description');
            $table->decimal('estimated_cost', 14, 2)->nullable();
            $table->foreignId('reported_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('reported_at');
            // Foto kerusakan disimpan di media_attachments (owner = laporan ini).
            $table->timestamps();

            $table->index(['vehicle_id', 'reported_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rental_damage_reports');
    }
};
