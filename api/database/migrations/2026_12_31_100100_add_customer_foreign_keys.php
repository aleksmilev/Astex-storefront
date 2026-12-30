<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Segments 07 and 12 left `customer_id` without a foreign key because `customers` did not exist yet.
 * A deleted customer takes their baskets with them; inquiries stay, without the link.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('baskets', function (Blueprint $table) {
            $table->foreign('customer_id')->references('id')->on('customers')->cascadeOnDelete();
        });

        Schema::table('inquiries', function (Blueprint $table) {
            $table->foreign('customer_id')->references('id')->on('customers')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('inquiries', function (Blueprint $table) {
            $table->dropForeign(['customer_id']);
        });

        Schema::table('baskets', function (Blueprint $table) {
            $table->dropForeign(['customer_id']);
        });
    }
};
