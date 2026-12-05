<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_inspections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rental_transaction_id')->constrained('rental_transactions')->cascadeOnDelete();
            $table->string('type', 10);                              // InspectionType: pickup / return
            $table->dateTime('inspected_at');
            $table->foreignId('inspected_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('odometer_km');
            $table->unsignedTinyInteger('fuel_level_percent')->nullable();
            $table->string('condition', 20);                         // VehicleCondition
            $table->json('checklist')->nullable();                   // mis. {"ban": true, "lampu": true, "dokumen": true}
            $table->text('notes')->nullable();
            // Foto/dokumentasi disimpan di media_attachments (owner = inspeksi ini).
            $table->timestamps();

            // Maksimal satu inspeksi pickup & satu inspeksi return per rental.
            $table->unique(['rental_transaction_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rental_inspections');
    }
};
