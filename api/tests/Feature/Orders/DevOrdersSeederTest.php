<?php

namespace Tests\Feature\Orders;

use App\Enums\DeliveryMethod;
use App\Enums\OrderStatus;
use App\Models\Customer;
use App\Models\Order;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\CustomerSeeder;
use Database\Seeders\DevOrdersSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DevOrdersSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_creates_12_orders_with_the_expected_status_mix_locally_and_only_once(): void
    {
        $this->app['env'] = 'local';
        $this->seed(CatalogSeeder::class);
        $this->seed(CustomerSeeder::class);

        $this->seed(DevOrdersSeeder::class);
        $this->seed(DevOrdersSeeder::class);

        $this->assertSame(12, Order::count());
        $this->assertSame(
            ['cancelled' => 1, 'confirmed' => 1, 'delivered' => 2, 'placed' => 4, 'processing' => 2, 'shipped' => 2],
            Order::query()->get()->countBy(fn (Order $o) => $o->status->value)->sortKeys()->all(),
        );
    }

    public function test_orders_have_correct_totals_events_pickups_and_demo_customer_links(): void
    {
        $this->app['env'] = 'local';
        $this->seed(CatalogSeeder::class);
        $this->seed(CustomerSeeder::class);
        $this->seed(DevOrdersSeeder::class);

        $orders = Order::query()->orderBy('created_at', 'desc')->get();
        $demo = Customer::query()->where('email', CustomerSeeder::DEV_EMAIL)->firstOrFail();

        foreach ($orders as $order) {
            $this->assertGreaterThan(0, $order->items()->count());
            $this->assertSame($order->subtotal_cents + $order->shipping_cents + $order->vat_cents, $order->total_cents);
            $this->assertSame('Система', $order->events()->get()->last()->by_name);
            $this->assertSame($order->status === OrderStatus::Placed ? 1 : 2, $order->events()->count());
        }

        $this->assertSame(2, $orders->where('delivery_method', DeliveryMethod::Pickup)->count());
        $this->assertTrue($orders->where('delivery_method', DeliveryMethod::Pickup)->every(fn (Order $o) => $o->shipping_cents === 0));
        $this->assertSame(4, $orders->where('customer_id', $demo->id)->count());
        $this->assertSame(4, Order::query()->where('status', OrderStatus::Placed)->count());
        $this->assertTrue($orders->first()->created_at->gt($orders->last()->created_at));
    }

    public function test_nothing_is_seeded_in_production(): void
    {
        $this->app['env'] = 'production';
        $this->seed(CatalogSeeder::class);

        $this->seed(DevOrdersSeeder::class);

        $this->assertSame(0, Order::count());
    }
}
