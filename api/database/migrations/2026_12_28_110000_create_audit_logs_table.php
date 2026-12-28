<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_id')->nullable()->constrained('admins')->nullOnDelete();
            $table->string('admin_name', 120);
            $table->string('action', 40)->index();
            $table->string('entity_type', 40)->index();
            $table->string('entity_id', 64)->nullable();
            $table->string('summary', 500);
            $table->jsonb('changes')->nullable();
            $table->ipAddress('ip')->nullable(); // inet on PostgreSQL
            $table->timestampTz('created_at')->index();

            $table->index(['entity_type', 'entity_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
    }
};
