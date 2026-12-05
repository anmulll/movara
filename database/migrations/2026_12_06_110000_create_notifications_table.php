<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('recipient_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('event_code', 80)->index();
            $table->string('idempotency_key', 190)->nullable()->unique();
            $table->string('title', 180);
            $table->text('body');
            $table->string('related_type', 100)->nullable();
            $table->unsignedBigInteger('related_id')->nullable();
            $table->dateTime('read_at')->nullable();
            $table->timestamps();

            $table->index(['recipient_user_id', 'read_at', 'created_at'], 'notifications_recipient_read_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
    }
};
