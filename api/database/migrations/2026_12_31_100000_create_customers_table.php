<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('email', 160);
            $table->string('password');
            $table->string('phone', 40)->nullable();
            $table->string('city', 80)->nullable();
            $table->string('address', 200)->nullable();
            $table->string('company', 160)->nullable();
            $table->string('eik', 13)->nullable();
            $table->timestampTz('email_verified_at')->nullable();
            $table->timestampTz('last_login_at')->nullable();
            $table->timestampTz('password_changed_at')->nullable();
            $table->rememberToken();
            $table->timestampsTz();
        });

        // Emails are unique case-insensitively (the model also lowercases them).
        DB::statement('CREATE UNIQUE INDEX customers_email_lower_unique ON customers (lower(email))');
    }

    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};
