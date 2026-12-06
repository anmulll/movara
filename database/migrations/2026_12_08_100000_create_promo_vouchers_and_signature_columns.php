<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('promo_vouchers')) {
            Schema::create('promo_vouchers', function (Blueprint $table) {
                $table->id();
                $table->string('code', 40)->unique();
                $table->string('name', 120);
                $table->string('discount_type', 20)->default('percent'); // percent | fixed
                $table->decimal('discount_value', 14, 2);
                $table->unsignedInteger('min_days')->default(1);
                $table->decimal('max_discount', 14, 2)->nullable();
                $table->unsignedInteger('quota')->nullable();
                $table->unsignedInteger('used_count')->default(0);
                $table->dateTime('valid_from')->nullable();
                $table->dateTime('valid_until')->nullable();
                $table->boolean('is_active')->default(true)->index();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('reservations') && ! Schema::hasColumn('reservations', 'promo_code')) {
            Schema::table('reservations', function (Blueprint $table) {
                $table->string('promo_code', 40)->nullable()->after('currency');
                $table->decimal('promo_discount', 14, 2)->default(0)->after('promo_code');
            });
        }

        if (Schema::hasTable('rental_inspections') && ! Schema::hasColumn('rental_inspections', 'signature_path')) {
            Schema::table('rental_inspections', function (Blueprint $table) {
                $table->string('signature_path', 255)->nullable()->after('notes');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('rental_inspections') && Schema::hasColumn('rental_inspections', 'signature_path')) {
            Schema::table('rental_inspections', function (Blueprint $table) {
                $table->dropColumn('signature_path');
            });
        }

        if (Schema::hasTable('reservations') && Schema::hasColumn('reservations', 'promo_code')) {
            Schema::table('reservations', function (Blueprint $table) {
                $table->dropColumn(['promo_code', 'promo_discount']);
            });
        }

        Schema::dropIfExists('promo_vouchers');
    }
};
