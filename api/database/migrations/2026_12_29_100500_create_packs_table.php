<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('packs', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('title', 40);
            $table->string('seats', 60);
            $table->string('image_path', 255)->nullable();
            $table->string('image_alt', 250)->nullable();
            $table->jsonb('image_variants')->nullable();
            $table->jsonb('items')->default('[]');
            $table->string('note', 120)->default('Цена според избраната конфигурация');
            $table->string('cta_label', 60)->default('Поискай оферта за пакета');
            $table->boolean('is_hidden')->default(false);
            $table->smallInteger('position')->default(0);
            $table->timestampsTz();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('packs');
    }
};
