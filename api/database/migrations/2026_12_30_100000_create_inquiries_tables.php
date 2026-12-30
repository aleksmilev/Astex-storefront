<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inquiries', function (Blueprint $table) {
            $table->id();
            $table->string('number', 12)->unique();
            $table->string('kind', 16)->index();
            $table->string('status', 16)->default('new')->index();
            $table->string('name', 220);
            $table->string('company', 220)->nullable();
            $table->string('email', 254);
            $table->string('phone', 20)->nullable();
            $table->text('message')->nullable();
            $table->string('site_type', 16)->nullable();
            $table->string('subject', 16)->nullable();
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            // No foreign key yet: `customers` does not exist before segment 13, which adds it (ON DELETE SET NULL).
            $table->unsignedBigInteger('customer_id')->nullable()->index();
            $table->text('admin_note')->nullable();
            // Microsecond precision: `updated_at` is the optimistic-lock token of the admin form.
            $table->timestampsTz(6);
            $table->index(['status', 'created_at']);
        });

        Schema::create('inquiry_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('inquiry_id')->constrained()->cascadeOnDelete();
            $table->string('item_type', 10);
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->foreignId('pack_id')->nullable()->constrained('packs')->nullOnDelete();
            $table->string('name', 220);
            $table->string('sku', 80)->nullable();
            $table->string('config', 500)->nullable();
            $table->jsonb('options')->default('[]');
            $table->unsignedInteger('qty');
            // Null = "по оферта" (packs and other items without a price).
            $table->unsignedInteger('unit_base_cents')->nullable();
            $table->unsignedSmallInteger('position')->default(0);
        });

        Schema::create('inquiry_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('inquiry_id')->constrained()->cascadeOnDelete();
            $table->string('type', 10);
            $table->string('from', 32)->nullable();
            $table->string('to', 255)->nullable();
            $table->foreignId('admin_id')->nullable()->constrained('admins')->nullOnDelete();
            $table->string('by_name', 120);
            $table->timestampTz('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inquiry_events');
        Schema::dropIfExists('inquiry_items');
        Schema::dropIfExists('inquiries');
    }
};
