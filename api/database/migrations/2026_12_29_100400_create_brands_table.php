<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('brands', function (Blueprint $table) {
            $table->id();
            $table->string('name', 60);
            $table->string('slug', 80)->unique();
            $table->timestampsTz();
        });

        DB::statement('CREATE UNIQUE INDEX brands_name_lower_unique ON brands (lower(name))');
    }

    public function down(): void
    {
        Schema::dropIfExists('brands');
    }
};
