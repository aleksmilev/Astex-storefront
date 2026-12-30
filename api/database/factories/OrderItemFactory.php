<?php

namespace Database\Factories;

use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * A single-piece line with no tier. Use `OrderFactory::withItems()` to get an order whose totals match its lines.
 *
 * @extends Factory<OrderItem>
 */
class OrderItemFactory extends Factory
{
    public function definition(): array
    {
        return [
            'order_id' => Order::factory(),
            'product_id' => null,
            'sku' => 'AX-'.fake()->unique()->numberBetween(2000, 9999),
            'name' => fake()->words(3, true),
            'image_path' => null,
            'options' => [],
            'qty' => 1,
            'unit_base_cents' => 68900,
            'tier_factor_bp' => 10000,
            'unit_cents' => 68900,
            'line_cents' => 68900,
            'position' => 0,
        ];
    }
}
