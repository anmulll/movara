<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('rental_code', 30)->unique();
            // Satu reservation hanya menghasilkan satu transaksi rental.
            $table->foreignId('reservation_id')->unique()->constrained('reservations')->restrictOnDelete();
            $table->foreignId('vehicle_id')->constrained('vehicles')->restrictOnDelete();
            // Disalin dari reservation; FK menunggu kontrak customer_id final (D-13).
            $table->foreignId('customer_id')->constrained('customers')->restrictOnDelete(); // disalin dari reservation
            $table->foreignId('branch_id')->constrained('branches');                       // cabang pickup
            $table->foreignId('return_branch_id')->nullable()->constrained('branches');   // cabang return
            $table->string('status', 20)->index();                                        // RentalStatus

            // Penjaga di level database: terisi vehicle_id selama rental belum Completed,
            // dikosongkan saat Completed. UNIQUE => satu kendaraan tidak bisa punya dua rental terbuka.
            $table->unsignedBigInteger('open_vehicle_id')->nullable()->unique();

            $table->dateTime('scheduled_start_at');
            $table->dateTime('scheduled_end_at');

            $table->dateTime('picked_up_at');
            $table->foreignId('picked_up_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('start_odometer_km');

            $table->dateTime('returned_at')->nullable();
            $table->foreignId('returned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('end_odometer_km')->nullable();

            $table->dateTime('completed_at')->nullable();
            $table->foreignId('completed_by')->nullable()->constrained('users')->nullOnDelete();

            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['vehicle_id', 'picked_up_at']);
            $table->index(['branch_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rental_transactions');
    }
};
