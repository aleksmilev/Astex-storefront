<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('newsletter_subscribers', function (Blueprint $table) {
            $table->id();
            $table->string('email', 254);
            $table->string('status', 20)->default('pending');
            $table->string('token', 40)->unique();
            $table->string('consent_text', 500);
            $table->string('ip', 45)->nullable();
            $table->timestampTz('confirmation_sent_at')->nullable();
            $table->timestampTz('confirmed_at')->nullable();
            $table->timestampTz('unsubscribed_at')->nullable();
            $table->timestampsTz();
            $table->index('status');
        });

        // One row per address, whatever the letter case.
        DB::statement('create unique index newsletter_subscribers_email_unique on newsletter_subscribers (lower(email))');
    }

    public function down(): void
    {
        Schema::dropIfExists('newsletter_subscribers');
    }
};
