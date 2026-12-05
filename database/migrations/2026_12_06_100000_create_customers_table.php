<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->restrictOnDelete();
            $table->text('identity_number_ciphertext')->nullable();
            $table->char('identity_number_hash', 64)->nullable()->index();
            $table->text('sim_number_ciphertext')->nullable();
            $table->text('address')->nullable();
            $table->string('verification_status', 30)->default('unverified')->index();
            $table->string('account_status', 30)->default('active')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};
