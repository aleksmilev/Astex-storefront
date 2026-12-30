<?php

namespace Database\Factories;

use App\Enums\DeliveryMethod;
use App\Enums\OrderStatus;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Services\Pricing\PriceCalculator;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * Orders whose totals always match their items: after creating, the totals are recomputed from the lines with
 * the same PriceCalculator the real placing uses. A bare `create()` has no items and zero totals; add lines with
 * `withItems()`. `withInitialEvent()` adds the «Система» event the placer writes.
 *
 * @extends Factory<Order>
 */
class OrderFactory extends Factory
{
    public function definition(): array
    {
        return [
            'number' => 'AX-'.fake()->unique()->numberBetween(1000000, 9999999),
            'status' => OrderStatus::Placed,
            'customer_name' => fake()->name(),
            'company' => null,
            'eik' => null,
            'email' => fake()->unique()->safeEmail(),
            'phone' => '+359 88 123 4567',
            'delivery_method' => DeliveryMethod::Delivery,
            'city' => 'София',
            'address' => 'бул. Витоша 10',
            'notes' => null,
            'subtotal_cents' => 0,
            'shipping_cents' => 0,
            'vat_cents' => 0,
            'total_cents' => 0,
            'vat_rate_bp' => 2000,
            'vat_shown' => false,
            'terms_accepted_at' => now(),
            'is_paid' => false,
        ];
    }

    public function configure(): static
    {
        return $this->afterCreating(fn (Order $order) => self::recalculate($order));
    }

    /**
     * Add lines. Each: name, sku, qty (default 1), unit_base_cents (default 68900), options, product_id, image_path.
     *
     * @param  list<array<string, mixed>>|null  $lines  Null adds one default line of two pieces.
     */
    public function withItems(?array $lines = null): static
    {
        $lines ??= [['qty' => 2]];

        return $this->afterCreating(function (Order $order) use ($lines) {
            $position = (int) $order->items()->reorder()->max('position');
            foreach ($lines as $line) {
                $unitBase = (int) ($line['unit_base_cents'] ?? 68900);
                $qty = (int) ($line['qty'] ?? 1);
                $price = app(PriceCalculator::class)->line($unitBase, $qty);

                $order->items()->create([
                    'product_id' => $line['product_id'] ?? null,
                    'sku' => $line['sku'] ?? 'AX-'.fake()->unique()->numberBetween(2000, 9999),
                    'name' => $line['name'] ?? fake()->words(3, true),
                    'image_path' => $line['image_path'] ?? null,
                    'options' => $line['options'] ?? [],
                    'qty' => $qty,
                    'unit_base_cents' => $unitBase,
                    'tier_factor_bp' => 10000 - $price->tierBp,
                    'unit_cents' => $price->unit,
                    'line_cents' => $price->line,
                    'position' => ++$position,
                ]);
            }
            self::recalculate($order);
        });
    }

    public function status(OrderStatus $status): static
    {
        return $this->state(['status' => $status]);
    }

    public function pickup(): static
    {
        return $this->state(['delivery_method' => DeliveryMethod::Pickup, 'address' => null]);
    }

    public function paid(?string $on = null): static
    {
        return $this->state(['is_paid' => true, 'paid_on' => $on ?? now()->format('Y-m-d')]);
    }

    public function forCustomer(?Customer $customer = null): static
    {
        return $this->state(function () use ($customer) {
            $customer ??= Customer::factory()->create();

            return ['customer_id' => $customer->id, 'email' => $customer->email, 'customer_name' => $customer->name];
        });
    }

    public function withCompany(string $company = 'Тест ООД', string $eik = '123456789'): static
    {
        return $this->state(['company' => $company, 'eik' => $eik]);
    }

    public function withIdempotencyKey(?string $key = null): static
    {
        return $this->state(['idempotency_key' => $key ?? (string) Str::uuid()]);
    }

    public function withInitialEvent(): static
    {
        return $this->afterCreating(function (Order $order) {
            $order->events()->create([
                'type' => 'status',
                'from' => null,
                'to' => 'placed',
                'by_name' => 'Система',
                'created_at' => $order->created_at,
            ]);
        });
    }

    /** Totals from the stored lines: subtotal, shipping for delivery only, VAT once on both. */
    public static function recalculate(Order $order): void
    {
        $calculator = app(PriceCalculator::class);
        $items = $order->items()->reorder()->get();

        $lines = $items->map(fn (OrderItem $i) => $calculator->line($i->unit_base_cents, $i->qty))->all();
        $shipping = $calculator->shippingCents($order->delivery_method->value, $items->isNotEmpty());
        $totals = $calculator->totals($lines, $shipping);

        $order->forceFill([
            'subtotal_cents' => $totals->subtotal,
            'shipping_cents' => $totals->shipping,
            'vat_cents' => $totals->vat,
            'total_cents' => $totals->total,
            'vat_rate_bp' => $totals->vatRateBp,
        ])->saveQuietly();
        $order->unsetRelation('items');
    }
}
