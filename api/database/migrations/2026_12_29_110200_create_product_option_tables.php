<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('product_option_groups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('label', 60);
            $table->smallInteger('position')->default(0);
            $table->timestampsTz();

            $table->index(['product_id', 'position']);
        });

        Schema::create('product_option_choices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_option_group_id')->constrained()->cascadeOnDelete();
            $table->string('label', 60);
            $table->integer('extra_cents')->default(0);
            $table->smallInteger('position')->default(0);
            $table->timestampsTz();

            $table->index(['product_option_group_id', 'position']);
        });

        DB::statement('ALTER TABLE product_option_choices ADD CONSTRAINT product_option_choices_extra_check CHECK (extra_cents >= 0)');
    }

    public function down(): void
    {
        Schema::dropIfExists('product_option_choices');
        Schema::dropIfExists('product_option_groups');
    }
};
