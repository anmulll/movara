<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_charges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rental_transaction_id')->constrained('rental_transactions')->cascadeOnDelete();
            $table->foreignId('rental_damage_report_id')->nullable()->constrained('rental_damage_reports')->nullOnDelete();
            $table->string('type', 20);                              // ChargeType
            $table->string('description');
            $table->decimal('amount', 14, 2);
            // Diisi modul Billing (Gizalda) saat biaya ini ditagihkan.
            $table->foreignId('invoice_id')->nullable()->constrained('invoices')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['rental_transaction_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rental_charges');
    }
};
