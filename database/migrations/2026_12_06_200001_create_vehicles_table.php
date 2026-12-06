<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->string('vehicle_code', 30)->unique();          // kode internal, mis. MKS-0001
            $table->string('plate_number', 15)->unique();          // nomor polisi, disimpan tanpa spasi & huruf besar
            $table->foreignId('vehicle_category_id')->constrained('vehicle_categories');
            $table->foreignId('branch_id')->constrained('branches');
            $table->string('brand', 50);
            $table->string('model', 50);
            $table->unsignedSmallInteger('year');
            $table->string('type', 30);                            // mis. MPV, SUV, City Car, Motor
            $table->string('transmission', 10)->nullable();        // manual / automatic
            $table->unsignedTinyInteger('seat_capacity')->nullable();
            $table->string('color', 30)->nullable();
            // null = pakai base_daily_rate kategori.
            $table->decimal('daily_rate', 14, 2)->nullable();
            $table->string('status', 20)->default('available');    // App\Modules\Fleet\Enums\VehicleStatus
            $table->string('condition', 20)->default('good');      // App\Modules\Fleet\Enums\VehicleCondition
            $table->unsignedInteger('odometer_km')->default(0);
            // Lokasi statis/terakhir diketahui. Lokasi real-time dari GPS milik Shalom.
            $table->string('current_location')->nullable();
            $table->date('next_maintenance_date')->nullable();
            $table->unsignedInteger('next_maintenance_km')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['branch_id', 'status']);
            $table->index(['vehicle_category_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicles');
    }
};
