<?php

namespace Tests\Feature\Orders;

use App\Enums\DeliveryMethod;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Services\Orders\OrderNumberGenerator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderModelTest extends TestCase
{
    use RefreshDatabase;

    private function find(string $term): array
    {
        return Order::query()->search($term)->pluck('number')->all();
    }

    public function test_search_matches_the_number_with_or_without_hash_and_prefix_digits(): void
    {
        Order::factory()->create(['number' => 'AX-4821937']);
        Order::factory()->create(['number' => 'AX-1239821']);

        $this->assertSame(['AX-4821937'], $this->find('#482'));
        $this->assertSame(['AX-4821937'], $this->find('482'));
        $this->assertSame(['AX-4821937'], $this->find('  #AX-4821937 '));
        // Both numbers contain 821 inside: the substring rule still finds them (demo behaviour).
        $this->assertEqualsCanonicalizing(['AX-4821937', 'AX-1239821'], $this->find('821'));
    }

    public function test_a_digits_prefix_only_matches_the_start_of_the_digits_not_the_prefix_letters(): void
    {
        Order::factory()->create(['number' => 'AX-4821937', 'phone' => '+359 88 000 0000']);

        $this->assertSame([], $this->find('1000000'));
        $this->assertSame(['AX-4821937'], $this->find('4821937'));
    }

    public function test_search_matches_the_phone_with_and_without_spaces(): void
    {
        Order::factory()->create(['number' => 'AX-1000001', 'phone' => '+359 88 123 4567']);
        Order::factory()->create(['number' => 'AX-1000002', 'phone' => '0899 765 432']);

        $this->assertSame(['AX-1000001'], $this->find('88 123'));
        $this->assertSame(['AX-1000001'], $this->find('+359881234567'));
        $this->assertSame(['AX-1000002'], $this->find('0899765432'));
    }

    public function test_search_matches_name_company_and_email_case_insensitively_in_cyrillic(): void
    {
        Order::factory()->create(['number' => 'AX-1000001', 'customer_name' => 'Иван Петров', 'company' => 'Алфа ЕООД', 'email' => 'Ivan@Example.bg']);
        Order::factory()->create(['number' => 'AX-1000002']);

        $this->assertSame(['AX-1000001'], $this->find('ИВАН'));
        $this->assertSame(['AX-1000001'], $this->find('алфа'));
        $this->assertSame(['AX-1000001'], $this->find('ivan@example'));
    }

    public function test_search_matches_item_names_and_skus(): void
    {
        Order::factory()->withItems([['name' => 'Lenovo ThinkPad E16', 'sku' => 'AX-1001']])->create(['number' => 'AX-1000001']);
        Order::factory()->withItems([['name' => 'Dell Monitor', 'sku' => 'AX-1004']])->create(['number' => 'AX-1000002']);

        $this->assertSame(['AX-1000001'], $this->find('thinkpad'));
        $this->assertSame(['AX-1000002'], $this->find('ax-1004'));
        $this->assertSame([], $this->find('printer'));
    }

    public function test_like_characters_in_the_search_are_literal(): void
    {
        Order::factory()->create(['customer_name' => 'Иван']);

        $this->assertSame([], $this->find('%'));
        $this->assertSame([], $this->find('_'));
        $this->assertCount(1, Order::query()->search(null)->get());
        $this->assertCount(1, Order::query()->search('  ')->get());
    }

    public function test_the_sofia_date_range_is_inclusive_and_uses_sofia_days(): void
    {
        // 23:30 UTC on 2026-12-01 is already 2026-12-02 01:30 in Sofia.
        $late = Order::factory()->create(['number' => 'AX-1000001', 'created_at' => '2026-12-01 23:30:00+00']);
        // 21:59:59 UTC is still 23:59:59 on 2026-12-01 in Sofia.
        $edge = Order::factory()->create(['number' => 'AX-1000002', 'created_at' => '2026-12-01 21:59:59+00']);
        // 22:00:00 UTC is the first second of 2026-12-02 in Sofia.
        $start = Order::factory()->create(['number' => 'AX-1000003', 'created_at' => '2026-12-01 22:00:00+00']);

        $on = fn (?string $from, ?string $to) => Order::query()->createdBetweenSofia($from, $to)->orderBy('number')->pluck('number')->all();

        $this->assertSame(['AX-1000001', 'AX-1000003'], $on('2026-12-02', '2026-12-02'));
        $this->assertSame(['AX-1000002'], $on('2026-12-01', '2026-12-01'));
        $this->assertSame(['AX-1000001', 'AX-1000002', 'AX-1000003'], $on(null, null));
        $this->assertSame(['AX-1000001', 'AX-1000003'], $on('2026-12-02', null));
        $this->assertSame(['AX-1000002'], $on(null, '2026-12-01'));
        $this->assertNotNull($late->id.$edge->id.$start->id);
    }

    public function test_factory_totals_match_the_items(): void
    {
        $order = Order::factory()->withItems([
            ['qty' => 5, 'unit_base_cents' => 68900],
            ['qty' => 1, 'unit_base_cents' => 1000],
        ])->create();

        $order->refresh()->load('items');

        // 5 pcs get −3 %: round(68900 × 0.97) = 66833; the second line has no tier.
        $this->assertSame([66833, 1000], $order->items->pluck('unit_cents')->all());
        $this->assertSame([9700, 10000], $order->items->pluck('tier_factor_bp')->all());
        $this->assertSame(66833 * 5 + 1000, $order->subtotal_cents);
        $this->assertSame(590, $order->shipping_cents);
        $this->assertSame((int) round(($order->subtotal_cents + 590) * 0.2), $order->vat_cents);
        $this->assertSame($order->subtotal_cents + 590 + $order->vat_cents, $order->total_cents);
        $this->assertSame(6, $order->itemsQty());
    }

    public function test_a_pickup_order_has_no_shipping(): void
    {
        $order = Order::factory()->pickup()->withItems()->create();

        $this->assertTrue($order->isPickup());
        $this->assertSame(0, $order->shipping_cents);
        $this->assertNull($order->address);
        $this->assertSame(DeliveryMethod::Pickup, $order->delivery_method);
    }

    public function test_status_labels(): void
    {
        $this->assertSame(
            ['Нова', 'Потвърдена', 'В обработка', 'Изпратена', 'Доставена', 'Отказана'],
            array_map(fn (OrderStatus $s) => $s->label(), OrderStatus::cases()),
        );
    }

    public function test_events_are_listed_newest_first(): void
    {
        $order = Order::factory()->create();
        $order->events()->create(['type' => 'status', 'from' => null, 'to' => 'placed', 'by_name' => 'Система', 'created_at' => '2026-12-01 10:00:00+00']);
        $order->events()->create(['type' => 'status', 'from' => 'placed', 'to' => 'confirmed', 'by_name' => 'Test Admin', 'created_at' => '2026-12-02 10:00:00+00']);

        $this->assertSame(['confirmed', 'placed'], $order->events()->get()->pluck('to')->all());
    }

    public function test_the_number_generator_retries_on_collision_and_gives_up(): void
    {
        Order::factory()->create(['number' => 'AX-1000000']);
        $values = [1000000, 1000000, 2345678];
        $generator = new OrderNumberGenerator(function () use (&$values) {
            return array_shift($values);
        });

        $this->assertSame('AX-2345678', $generator->generate());

        $this->expectException(\RuntimeException::class);
        (new OrderNumberGenerator(fn () => 1000000))->generate();
    }

    public function test_the_generated_number_has_the_expected_shape(): void
    {
        $this->assertMatchesRegularExpression('/^AX-\d{7}$/', (new OrderNumberGenerator)->generate());
    }
}
