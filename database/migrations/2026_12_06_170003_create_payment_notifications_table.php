<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_id')->nullable()->constrained('payments')->nullOnDelete();
            $table->string('provider_code', 40)->default('doku_checkout');
            $table->string('provider_event_key', 190);
            $table->char('payload_hash', 64);
            $table->boolean('signature_valid')->default(false);
            $table->string('processing_status', 30)->index();
            $table->json('sanitized_payload_json')->nullable();
            $table->string('error_message', 255)->nullable();
            $table->dateTime('received_at');
            $table->dateTime('processed_at')->nullable();
            $table->timestamps();

            $table->unique(['provider_code', 'provider_event_key'], 'payment_notifications_provider_event_uq');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_notifications');
    }
};
