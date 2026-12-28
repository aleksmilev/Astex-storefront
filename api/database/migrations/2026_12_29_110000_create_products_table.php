<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('sku', 80);
            $table->string('slug', 320)->unique();
            $table->string('name', 220);
            $table->foreignId('brand_id')->constrained()->restrictOnDelete();
            $table->foreignId('category_id')->constrained()->restrictOnDelete();
            $table->text('description')->default('');
            $table->string('warranty', 60)->nullable();
            $table->boolean('in_stock')->default(true);
            $table->integer('price_cents');
            $table->string('discount_kind', 10)->nullable();
            $table->integer('discount_value')->default(0);
            $table->string('discount_display', 10)->default('percent');
            $table->date('discount_starts_on')->nullable();
            $table->date('discount_ends_on')->nullable();
            $table->boolean('legacy_promo')->default(false);
            $table->jsonb('spec_lines')->default('[]');
            $table->jsonb('attribute_values')->default('{}');
            $table->boolean('is_archived')->default(false);
            // updated_at is the optimistic-lock token, so it needs microseconds (see HasMicrosecondTimestamps).
            $table->timestampsTz(6);
        });

        DB::statement('CREATE UNIQUE INDEX products_sku_lower_unique ON products (lower(sku))');
        DB::statement('ALTER TABLE products ADD CONSTRAINT products_price_check CHECK (price_cents >= 0)');
        DB::statement("ALTER TABLE products ADD CONSTRAINT products_discount_kind_check CHECK (discount_kind IS NULL OR discount_kind IN ('percent', 'amount'))");
        DB::statement('ALTER TABLE products ADD CONSTRAINT products_discount_value_check CHECK (discount_value >= 0)');
        DB::statement("ALTER TABLE products ADD CONSTRAINT products_discount_display_check CHECK (discount_display IN ('percent', 'amount'))");
        DB::statement('ALTER TABLE products ADD CONSTRAINT products_discount_dates_check CHECK (discount_starts_on IS NULL OR discount_ends_on IS NULL OR discount_ends_on >= discount_starts_on)');
        DB::statement('CREATE INDEX products_attribute_values_gin ON products USING gin (attribute_values jsonb_path_ops)');
        DB::statement('CREATE INDEX products_category_active_idx ON products (category_id) WHERE NOT is_archived');
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
