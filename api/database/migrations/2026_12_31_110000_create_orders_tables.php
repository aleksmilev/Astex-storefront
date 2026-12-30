<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('number', 12)->unique();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
            $table->string('status', 16)->default('placed');

            // Customer snapshot, as typed at checkout.
            $table->string('customer_name', 120);
            $table->string('company', 160)->nullable();
            $table->string('eik', 13)->nullable();
            $table->string('email', 160);
            $table->string('phone', 20);

            $table->string('delivery_method', 16);
            $table->string('city', 80);
            $table->string('address', 200)->nullable();
            $table->text('notes')->nullable();

            // Money is integer EUR cents, excluding VAT unless the name says otherwise.
            $table->unsignedInteger('subtotal_cents');
            $table->unsignedInteger('shipping_cents');
            $table->unsignedInteger('vat_cents');
            $table->unsignedInteger('total_cents');
            $table->unsignedSmallInteger('vat_rate_bp');
            // The state of the header VAT switch when the order was placed (kept for reference, as in the demo).
            $table->boolean('vat_shown')->default(false);
            $table->timestampTz('terms_accepted_at');

            // Processing, entered by staff.
            $table->string('shipment_ref', 120)->nullable();
            $table->string('proforma_number', 40)->nullable();
            $table->boolean('is_paid')->default(false);
            $table->date('paid_on')->nullable();
            $table->text('admin_note')->nullable();

            // Double-submit protection and the guest owner of the idempotency scope.
            $table->uuid('idempotency_key')->nullable()->unique();
            $table->uuid('owner_token')->nullable();

            // Microsecond precision: `updated_at` is the optimistic-lock token of the admin form.
            $table->timestampsTz(6);

            $table->index('status');
            $table->index('created_at');
            $table->index('customer_id');
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->string('sku', 80);
            $table->string('name', 220);
            $table->string('image_path', 500)->nullable();
            // [{label, choice, extra_cents}]
            $table->jsonb('options')->default('[]');
            $table->unsignedInteger('qty');
            $table->unsignedInteger('unit_base_cents');
            $table->unsignedSmallInteger('tier_factor_bp');
            $table->unsignedInteger('unit_cents');
            $table->unsignedInteger('line_cents');
            $table->unsignedSmallInteger('position')->default(0);
        });

        Schema::create('order_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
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
        Schema::dropIfExists('order_events');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
    }
};
