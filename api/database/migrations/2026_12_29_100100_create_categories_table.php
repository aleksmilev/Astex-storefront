<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_group_id')->constrained()->restrictOnDelete();
            $table->string('name', 100);
            $table->string('slug', 140)->unique();
            $table->string('kind', 10)->default('listing');
            // Page categories link to a storefront page instead of holding products.
            $table->string('page_path', 200)->nullable();
            $table->text('description')->nullable();
            $table->string('icon', 40)->nullable();
            $table->string('image_path', 255)->nullable();
            $table->string('image_alt', 250)->nullable();
            $table->jsonb('image_variants')->nullable();
            $table->smallInteger('position')->default(0);
            $table->boolean('is_archived')->default(false);
            $table->string('meta_title', 160)->nullable();
            $table->string('meta_description', 300)->nullable();
            $table->timestampsTz();

            $table->index(['category_group_id', 'position']);
        });

        DB::statement('CREATE UNIQUE INDEX categories_name_lower_unique ON categories (lower(name))');
        DB::statement("ALTER TABLE categories ADD CONSTRAINT categories_kind_check CHECK (kind IN ('listing', 'page'))");
        DB::statement("ALTER TABLE categories ADD CONSTRAINT categories_page_path_check CHECK (kind <> 'page' OR page_path IS NOT NULL)");
    }

    public function down(): void
    {
        Schema::dropIfExists('categories');
    }
};
