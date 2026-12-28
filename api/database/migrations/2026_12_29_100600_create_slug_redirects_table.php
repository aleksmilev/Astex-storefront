<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('slug_redirects', function (Blueprint $table) {
            $table->id();
            $table->string('entity_type', 20);
            $table->string('old_slug', 320);
            $table->unsignedBigInteger('entity_id');
            $table->timestampsTz();

            $table->unique(['entity_type', 'old_slug']);
        });

        DB::statement("ALTER TABLE slug_redirects ADD CONSTRAINT slug_redirects_type_check CHECK (entity_type IN ('product', 'category'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('slug_redirects');
    }
};
