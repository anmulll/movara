<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reservations', function (Blueprint $table) {
            $table->id();
            $table->string('booking_code', 30)->unique();
            // customer_id & vehicle_id: FK ditambah migration terpisah setelah tabel customers/vehicles
            // milik rekan tersedia (lihat docs/decision-log.md D-08).
            $table->unsignedBigInteger('customer_id')->index();
            $table->unsignedBigInteger('vehicle_id');
            $table->foreignId('branch_id')->constrained('branches');              // lokasi pickup
            $table->foreignId('return_branch_id')->nullable()->constrained('branches'); // lokasi return
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('start_at');
            $table->dateTime('end_at');
            $table->string('status', 20)->index();
            $table->decimal('quoted_total', 14, 2)->nullable();
            $table->char('currency', 3)->default('IDR');
            $table->dateTime('hold_expires_at')->nullable();
            $table->dateTime('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['vehicle_id', 'start_at', 'end_at', 'status'], 'reservations_vehicle_period_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reservations');
    }
};
