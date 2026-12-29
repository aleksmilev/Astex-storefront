<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Exactly the 12 demo pages, seeded; admins edit them but cannot add or delete.
        Schema::create('info_pages', function (Blueprint $table) {
            $table->id();
            $table->string('key', 20)->unique();
            $table->string('slug', 80)->unique();
            $table->string('title', 120);
            $table->string('lead', 600);
            $table->string('photo_path')->nullable();
            $table->jsonb('sections');
            $table->string('nav_group', 40);
            $table->smallInteger('position');
            $table->boolean('needs_legal_review')->default(false);
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('info_pages');
    }
};
