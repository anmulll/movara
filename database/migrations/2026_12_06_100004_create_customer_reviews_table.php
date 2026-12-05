<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained('customers')->restrictOnDelete();
            $table->unsignedBigInteger('rental_id')->nullable()->index();
            $table->unsignedTinyInteger('rating');
            $table->text('review_text')->nullable();
            $table->string('status', 30)->default('published')->index();
            $table->timestamps();

            $table->unique(['customer_id', 'rental_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_reviews');
    }
};
