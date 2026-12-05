<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_number', 40)->unique();
            // customer_id & rental_id: FK ditambah lewat migration terpisah setelah tabel
            // customers (Caca) & rental_transactions (Yusuf) tersedia (lihat docs/decision-log.md D-08).
            $table->unsignedBigInteger('customer_id')->index();
            $table->foreignId('reservation_id')->nullable()->constrained('reservations')->restrictOnDelete();
            $table->unsignedBigInteger('rental_id')->nullable()->index();
            $table->foreignId('branch_id')->constrained('branches')->restrictOnDelete();
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->decimal('discount_total', 14, 2)->default(0);
            $table->decimal('additional_charges', 14, 2)->default(0);
            $table->decimal('total_amount', 14, 2);
            $table->char('currency', 3)->default('IDR');
            $table->string('status', 30)->index();
            $table->dateTime('issued_at');
            $table->dateTime('due_at')->nullable();
            $table->dateTime('paid_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['customer_id', 'status'], 'invoices_customer_status_idx');
            $table->index(['reservation_id', 'status'], 'invoices_reservation_status_idx');
            $table->index(['branch_id', 'status'], 'invoices_branch_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoices');
    }
};
