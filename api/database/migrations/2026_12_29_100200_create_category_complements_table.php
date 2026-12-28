<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('category_complements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->foreignId('complement_category_id')->constrained('categories')->cascadeOnDelete();
            $table->smallInteger('position')->default(0);
            $table->timestampsTz();

            $table->unique(['category_id', 'complement_category_id']);
        });

        DB::statement('ALTER TABLE category_complements ADD CONSTRAINT category_complements_not_self CHECK (category_id <> complement_category_id)');
    }

    public function down(): void
    {
        Schema::dropIfExists('category_complements');
    }
};
