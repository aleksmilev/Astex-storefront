<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('baskets', function (Blueprint $table) {
            $table->id();
            $table->uuid('owner_token')->nullable();
            // No foreign key yet: `customers` does not exist before segment 13, which adds it (ON DELETE CASCADE).
            $table->unsignedBigInteger('customer_id')->nullable()->index();
            $table->string('kind', 10);
            $table->timestampTz('last_activity_at', 6)->useCurrent();
            $table->timestampsTz();

            $table->index('last_activity_at');
        });

        DB::statement("ALTER TABLE baskets ADD CONSTRAINT baskets_kind_check CHECK (kind IN ('cart', 'quote', 'favorites'))");
        DB::statement('ALTER TABLE baskets ADD CONSTRAINT baskets_owner_check CHECK (owner_token IS NOT NULL OR customer_id IS NOT NULL)');
        DB::statement('CREATE UNIQUE INDEX baskets_owner_token_kind_unique ON baskets (owner_token, kind) WHERE owner_token IS NOT NULL');
        DB::statement('CREATE UNIQUE INDEX baskets_customer_kind_unique ON baskets (customer_id, kind) WHERE customer_id IS NOT NULL');

        Schema::create('basket_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('basket_id')->constrained()->cascadeOnDelete();
            $table->string('item_type', 10);
            $table->foreignId('product_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('pack_id')->nullable()->constrained()->cascadeOnDelete();
            $table->jsonb('choice_ids')->default('[]');
            $table->string('config_key', 100)->default('');
            $table->smallInteger('qty');
            $table->timestampsTz();
        });

        DB::statement("ALTER TABLE basket_items ADD CONSTRAINT basket_items_type_check CHECK (
            (item_type = 'product' AND product_id IS NOT NULL AND pack_id IS NULL)
            OR (item_type = 'pack' AND pack_id IS NOT NULL AND product_id IS NULL)
        )");
        DB::statement('ALTER TABLE basket_items ADD CONSTRAINT basket_items_qty_check CHECK (qty BETWEEN 1 AND 999)');
        DB::statement('CREATE UNIQUE INDEX basket_items_identity_unique ON basket_items (basket_id, item_type, coalesce(product_id, 0), coalesce(pack_id, 0), config_key)');
    }

    public function down(): void
    {
        Schema::dropIfExists('basket_items');
        Schema::dropIfExists('baskets');
    }
};
