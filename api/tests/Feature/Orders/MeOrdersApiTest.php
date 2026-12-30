<?php

namespace Tests\Feature\Orders;

use App\Enums\OrderStatus;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MeOrdersApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_guest_gets_401(): void
    {
        $this->getJson('/api/me/orders')->assertUnauthorized();
        $this->getJson('/api/me/orders/AX-1000001')->assertUnauthorized();
    }

    public function test_the_list_shows_only_own_orders_newest_first_with_totals_and_labels(): void
    {
        $me = Customer::factory()->create();
        $old = Order::factory()->forCustomer($me)->withItems([['qty' => 2], ['qty' => 1]])->create(['number' => 'AX-1000001', 'created_at' => now()->subDays(2)]);
        $new = Order::factory()->forCustomer($me)->withItems()->status(OrderStatus::Shipped)->create(['number' => 'AX-1000002', 'created_at' => now()->subDay()]);
        Order::factory()->forCustomer()->withItems()->create(['number' => 'AX-1000003']);
        Order::factory()->withItems()->create(['number' => 'AX-1000004']);

        $response = $this->actingAs($me, 'customer')->getJson('/api/me/orders')->assertOk();

        $response->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.number', 'AX-1000002')
            ->assertJsonPath('data.0.status', 'shipped')
            ->assertJsonPath('data.0.status_label', 'Изпратена')
            ->assertJsonPath('data.0.items_qty', 2)
            ->assertJsonPath('data.0.total.inc_vat', $new->total_cents)
            ->assertJsonPath('data.1.number', 'AX-1000001')
            ->assertJsonPath('data.1.items_qty', 3)
            ->assertJsonPath('data.1.total.ex_vat', $old->subtotal_cents + $old->shipping_cents)
            ->assertJsonPath('data.1.total.inc_vat', $old->total_cents)
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.last_page', 1);
        $this->assertSame(['number', 'created_at', 'items_qty', 'total', 'status', 'status_label'], array_keys($response->json('data.0')));
    }

    public function test_the_list_is_paged_by_ten(): void
    {
        $me = Customer::factory()->create();
        Order::factory()->count(12)->forCustomer($me)->create();

        $this->actingAs($me, 'customer')->getJson('/api/me/orders')
            ->assertJsonCount(10, 'data')->assertJsonPath('meta.last_page', 2)->assertJsonPath('meta.total', 12);
        $this->actingAs($me, 'customer')->getJson('/api/me/orders?page=2')->assertJsonCount(2, 'data')->assertJsonPath('meta.page', 2);
        $this->actingAs($me, 'customer')->getJson('/api/me/orders?per_page=1')->assertJsonCount(1, 'data')->assertJsonPath('meta.total', 12);
    }

    public function test_the_detail_has_items_totals_delivery_and_no_internal_fields(): void
    {
        $me = Customer::factory()->create();
        $product = Product::factory()->create(['slug' => 'visible-one']);
        $gone = Product::factory()->archived()->create(['slug' => 'gone-one']);
        $order = Order::factory()->forCustomer($me)->withCompany()->withItems([
            ['name' => 'Лаптоп', 'sku' => 'AX-1', 'qty' => 5, 'product_id' => $product->id, 'options' => [['label' => 'RAM', 'choice' => '32 GB', 'extra_cents' => 7000]]],
            ['name' => 'Стар', 'sku' => 'AX-2', 'product_id' => $gone->id],
        ])->create(['number' => 'AX-1000001', 'notes' => 'Звънете', 'admin_note' => 'ТАЙНА', 'proforma_number' => 'PF-1', 'idempotency_key' => '3d6f1a0e-1111-4111-8111-111111111111']);

        $response = $this->actingAs($me, 'customer')->getJson('/api/me/orders/AX-1000001')->assertOk();

        $response->assertJsonPath('data.number', 'AX-1000001')
            ->assertJsonPath('data.items.0.name', 'Лаптоп')
            ->assertJsonPath('data.items.0.qty', 5)
            ->assertJsonPath('data.items.0.options.0.choice', '32 GB')
            ->assertJsonPath('data.items.0.slug', 'visible-one')
            ->assertJsonPath('data.items.1.slug', null)
            ->assertJsonPath('data.totals.total.inc_vat', $order->total_cents)
            ->assertJsonPath('data.delivery.method_label', 'Доставка до адрес')
            ->assertJsonPath('data.delivery.city', 'София')
            ->assertJsonPath('data.customer.company', 'Тест ООД')
            ->assertJsonPath('data.customer.eik', '123456789')
            ->assertJsonPath('data.notes', 'Звънете')
            ->assertJsonPath('data.is_paid', false)
            ->assertJsonPath('data.payment_label', 'Очаква плащане');
        $body = $response->getContent();
        foreach (['ТАЙНА', 'PF-1', 'admin_note', 'proforma', 'idempotency', 'owner_token', '3d6f1a0e'] as $secret) {
            $this->assertStringNotContainsString($secret, $body);
        }
    }

    public function test_history_has_status_changes_only_and_the_latest_shipment_ref(): void
    {
        $me = Customer::factory()->create();
        $order = Order::factory()->forCustomer($me)->paid()->create(['number' => 'AX-1000001', 'shipment_ref' => 'SHIP-9', 'status' => 'shipped']);
        $order->events()->create(['type' => 'status', 'from' => null, 'to' => 'placed', 'by_name' => 'Система', 'created_at' => '2026-12-01 10:00:00+00']);
        $order->events()->create(['type' => 'note', 'to' => 'Бележката е променена', 'by_name' => 'Админ', 'created_at' => '2026-12-02 10:00:00+00']);
        $order->events()->create(['type' => 'payment', 'to' => 'Платена', 'by_name' => 'Админ', 'created_at' => '2026-12-03 10:00:00+00']);
        $order->events()->create(['type' => 'status', 'from' => 'placed', 'to' => 'shipped', 'by_name' => 'Админ', 'created_at' => '2026-12-04 10:00:00+00']);
        $order->events()->create(['type' => 'shipment', 'to' => 'SHIP-9', 'by_name' => 'Админ', 'created_at' => '2026-12-04 11:00:00+00']);

        $response = $this->actingAs($me, 'customer')->getJson('/api/me/orders/AX-1000001')->assertOk();

        $this->assertSame(['Нова', 'Изпратена'], array_column($response->json('data.history'), 'label'));
        $response->assertJsonPath('data.shipment_ref', 'SHIP-9')->assertJsonPath('data.payment_label', 'Платена');
        $this->assertStringNotContainsString('Бележката е променена', $response->getContent());
    }

    public function test_another_customers_or_unknown_number_is_404(): void
    {
        $me = Customer::factory()->create();
        Order::factory()->forCustomer()->create(['number' => 'AX-1000009']);
        Order::factory()->create(['number' => 'AX-1000008']);

        $this->actingAs($me, 'customer')->getJson('/api/me/orders/AX-1000009')->assertNotFound();
        $this->actingAs($me, 'customer')->getJson('/api/me/orders/AX-1000008')->assertNotFound();
        $this->actingAs($me, 'customer')->getJson('/api/me/orders/AX-0000000')->assertNotFound();
    }

    public function test_responses_are_never_cached(): void
    {
        $me = Customer::factory()->create();

        $this->actingAs($me, 'customer')->getJson('/api/me/orders')->assertHeader('Cache-Control', 'no-store, private');
    }
}
