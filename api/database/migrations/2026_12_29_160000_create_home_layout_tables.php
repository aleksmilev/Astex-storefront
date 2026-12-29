<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('home_sections', function (Blueprint $table) {
            $table->id();
            $table->string('key', 10)->unique();
            $table->smallInteger('position');
            $table->boolean('is_visible')->default(true);
            $table->timestampsTz();
        });

        Schema::create('home_product_lists', function (Blueprint $table) {
            $table->id();
            $table->string('list', 10);
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->smallInteger('position');
            $table->timestampsTz();

            $table->unique(['list', 'product_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('home_product_lists');
        Schema::dropIfExists('home_sections');
    }
};
