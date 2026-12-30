<?php

namespace Database\Factories;

use App\Models\Order;
use App\Models\OrderEvent;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrderEvent>
 */
class OrderEventFactory extends Factory
{
    public function definition(): array
    {
        return [
            'order_id' => Order::factory(),
            'type' => 'status',
            'from' => 'placed',
            'to' => 'confirmed',
            'by_name' => 'Система',
            'created_at' => now(),
        ];
    }
}
