<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('category_attributes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->string('key', 40);
            $table->string('label', 60);
            $table->string('type', 10);
            $table->string('unit', 20)->nullable();
            $table->string('spec_group', 60)->nullable();
            $table->boolean('is_filterable')->default(false);
            $table->smallInteger('position')->default(0);
            $table->timestampsTz();

            $table->unique(['category_id', 'key']);
        });

        DB::statement("ALTER TABLE category_attributes ADD CONSTRAINT category_attributes_type_check CHECK (type IN ('enum', 'number', 'boolean', 'text'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('category_attributes');
    }
};
