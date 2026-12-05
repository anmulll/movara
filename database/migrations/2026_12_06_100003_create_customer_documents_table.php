<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained('customers')->restrictOnDelete();
            $table->foreignId('media_attachment_id')->constrained('media_attachments')->restrictOnDelete();
            $table->string('document_type', 30);
            $table->date('expires_at')->nullable();
            $table->string('verification_status', 30)->default('pending')->index();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('verified_at')->nullable();
            $table->string('rejection_reason', 255)->nullable();
            $table->timestamps();

            $table->index(['customer_id', 'document_type', 'verification_status'], 'cust_docs_cust_type_verif_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_documents');
    }
};
