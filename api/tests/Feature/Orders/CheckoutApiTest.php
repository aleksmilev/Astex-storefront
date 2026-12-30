<?php

namespace Tests\Feature\Orders;

use App\Enums\BasketKind;
use App\Enums\OrderStatus;
use App\Events\OrderPlaced;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductOptionChoice;
use App\Services\Baskets\BasketOwner;
use App\Services\Orders\CheckoutData;
use App\Services\Orders\OrderPlacer;
use App\Support\ConfirmationToken;
use Carbon\CarbonImmutable;
use Illuminate\Auth\SessionGuard;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Tests\Feature\Baskets\BasketTestCase;

class CheckoutApiTest extends BasketTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        RateLimiter::clear('checkout');
    }

    /** @return array<string, mixed> */
    private function form(array $over = []): array
    {
        return array_merge([
            'name' => 'Иван Петров',
            'email' => 'Ivan@Example.BG',
            'phone' => '+359 88 123 4567',
            'city' => 'София',
            'address' => 'бул. Витоша 10',
            'delivery_method' => 'delivery',
            'terms_accepted' => true,
        ], $over);
    }

    private function checkout(array $over = [], ?string $key = null)
    {
        $headers = $key !== null ? ['Idempotency-Key' => $key] : [];

        return $this->asGuest()->postJson('/api/checkout', $this->form($over), $headers);
    }

    private function cart(): Basket
    {
        return $this->basket(BasketKind::Cart);
    }

    public function test_a_guest_order_is_priced_snapshotted_and_empties_the_cart(): void
    {
        $ids = $this->choices('AX-1001', ['32 GB', '512 GB SSD']);
        $this->line($this->cart(), 'AX-1001', 5, $ids);
        $this->line($this->cart(), 'AX-1009', 1);

        $response = $this->checkout(['company' => 'Алфа ЕООД', 'eik' => '123 456 789', 'notes' => ' Бързо '])->assertCreated();

        $order = Order::query()->with(['items', 'events'])->firstOrFail();
        $this->assertMatchesRegularExpression('/^AX-\d{7}$/', $order->number);
        $this->assertSame(OrderStatus::Placed, $order->status);
        $this->assertNull($order->customer_id);
        $this->assertSame($this->token, $order->owner_token);
        $this->assertSame('Иван Петров', $order->customer_name);
        $this->assertSame('ivan@example.bg', $order->email);
        $this->assertSame('123456789', $order->eik);
        $this->assertSame('Бързо', $order->notes);
        $this->assertNotNull($order->terms_accepted_at);
        $this->assertFalse($order->is_paid);

        $this->assertCount(2, $order->items);
        [$laptop, $other] = $order->items->all();
        $this->assertSame('AX-1001', $laptop->sku);
        $this->assertSame($this->product('AX-1001')->name, $laptop->name);
        $this->assertSame(5, $laptop->qty);
        $this->assertSame(9700, $laptop->tier_factor_bp);
        $this->assertSame((int) round($laptop->unit_base_cents * 0.97), $laptop->unit_cents);
        $this->assertSame($laptop->unit_cents * 5, $laptop->line_cents);
        $this->assertContains('32 GB', array_column($laptop->options, 'choice'));
        $this->assertSame(['label', 'choice', 'extra_cents'], array_keys($laptop->options[0]));
        $this->assertSame('AX-1009', $other->sku);
        $this->assertSame(10000, $other->tier_factor_bp);

        $subtotal = $laptop->line_cents + $other->line_cents;
        $this->assertSame($subtotal, $order->subtotal_cents);
        $this->assertSame(590, $order->shipping_cents);
        $this->assertSame((int) round(($subtotal + 590) * 0.2), $order->vat_cents);
        $this->assertSame($subtotal + 590 + $order->vat_cents, $order->total_cents);
        $this->assertSame(2000, $order->vat_rate_bp);

        $this->assertCount(1, $order->events);
        $event = $order->events[0];
        $this->assertSame(['status', null, 'placed', 'Система', null], [$event->type->value, $event->from, $event->to, $event->by_name, $event->admin_id]);

        $this->assertSame(0, BasketItem::query()->where('basket_id', $this->cart()->id)->count());

        $response->assertJsonPath('data.number', $order->number)
            ->assertJsonPath('data.status', 'placed')
            ->assertJsonPath('data.status_label', 'Нова')
            ->assertJsonPath('data.email', 'ivan@example.bg')
            ->assertJsonPath('data.delivery_method', 'delivery')
            ->assertJsonPath('data.items_count', 6)
            ->assertJsonPath('data.totals.total.inc_vat', $order->total_cents)
            ->assertJsonPath('data.totals.shipping.ex_vat', 590);
        $this->assertSame($order->id, ConfirmationToken::orderId($response->json('data.confirmation_token')));
    }

    public function test_pickup_has_no_shipping_and_the_address_is_optional(): void
    {
        $this->line($this->cart(), 'AX-1009', 1);

        $this->checkout(['delivery_method' => 'pickup', 'address' => null])->assertCreated();

        $order = Order::query()->firstOrFail();
        $this->assertSame(0, $order->shipping_cents);
        $this->assertNull($order->address);
        $this->assertSame((int) round($order->subtotal_cents * 0.2), $order->vat_cents);
    }

    public function test_the_address_is_required_for_delivery(): void
    {
        $this->line($this->cart(), 'AX-1009', 1);

        $this->checkout(['address' => ''])->assertUnprocessable()->assertJsonValidationErrors(['address']);
        $this->assertSame(0, Order::query()->count());
    }

    public function test_quantity_tiers_apply_at_five_and_ten(): void
    {
        [$five, $ten, $four] = $this->fillerProducts(3);
        foreach ([[$five, 5], [$ten, 10], [$four, 4]] as [$p, $qty]) {
            $p->update(['price_cents' => 10000, 'in_stock' => true]);
            BasketItem::create(['basket_id' => $this->cart()->id, 'item_type' => 'product', 'product_id' => $p->id, 'choice_ids' => [], 'config_key' => '', 'qty' => $qty]);
        }

        $this->checkout()->assertCreated();

        $items = Order::query()->firstOrFail()->items->keyBy('product_id');
        $this->assertSame([9700, 9700, 48500], [$items[$five->id]->tier_factor_bp, $items[$five->id]->unit_cents, $items[$five->id]->line_cents]);
        $this->assertSame([9500, 9500, 95000], [$items[$ten->id]->tier_factor_bp, $items[$ten->id]->unit_cents, $items[$ten->id]->line_cents]);
        $this->assertSame([10000, 10000, 40000], [$items[$four->id]->tier_factor_bp, $items[$four->id]->unit_cents, $items[$four->id]->line_cents]);
    }

    public function test_an_active_promotion_is_used_and_a_scheduled_one_is_not(): void
    {
        CarbonImmutable::setTestNow('2026-12-15 10:00:00');
        $active = Product::factory()->percentDiscount(1000, '2026-12-01', '2026-12-31')->create(['sku' => 'ZZ-A', 'slug' => 'zz-a', 'price_cents' => 10000, 'in_stock' => true]);
        $scheduled = Product::factory()->percentDiscount(1000, '2027-01-01', '2027-01-31')->create(['sku' => 'ZZ-B', 'slug' => 'zz-b', 'price_cents' => 10000, 'in_stock' => true]);
        foreach ([$active, $scheduled] as $p) {
            BasketItem::create(['basket_id' => $this->cart()->id, 'item_type' => 'product', 'product_id' => $p->id, 'choice_ids' => [], 'config_key' => '', 'qty' => 1]);
        }

        $this->checkout()->assertCreated();

        $items = Order::query()->firstOrFail()->items->keyBy('product_id');
        $this->assertSame(9000, $items[$active->id]->unit_base_cents);
        $this->assertSame(10000, $items[$scheduled->id]->unit_base_cents);
        CarbonImmutable::setTestNow();
    }

    public function test_option_extras_are_part_of_the_unit_base(): void
    {
        $product = $this->product('AX-1001');
        $ids = $this->choices('AX-1001', ['32 GB', '1 TB SSD']);
        $extras = $product->optionGroups->flatMap->choices->whereIn('id', $ids)->sum('extra_cents');
        $this->assertGreaterThan(0, $extras);
        $this->line($this->cart(), 'AX-1001', 1, $ids);

        $this->checkout()->assertCreated();

        $item = Order::query()->firstOrFail()->items[0];
        $this->assertSame($product->price()->selling + $extras, $item->unit_base_cents);
        $this->assertSame($extras, array_sum(array_column($item->options, 'extra_cents')));
    }

    public function test_an_empty_cart_is_refused(): void
    {
        $this->checkout()->assertUnprocessable()->assertJsonPath('message', 'Количката е празна.');

        $this->line($this->cart(), 'AX-1009', 1);
        $this->checkout()->assertCreated();
        $this->checkout()->assertUnprocessable()->assertJsonPath('message', 'Количката е празна.');
        $this->assertSame(1, Order::query()->count());
    }

    public function test_a_guest_without_any_basket_gets_the_empty_cart_message(): void
    {
        $this->postJson('/api/checkout', $this->form())->assertUnprocessable()->assertJsonPath('message', 'Количката е празна.');
    }

    public function test_an_on_request_line_blocks_the_order_and_nothing_is_created(): void
    {
        $line = $this->line($this->cart(), 'AX-1009', 1);
        $request = $this->line($this->cart(), 'AX-1008', 1);

        $this->checkout()->assertUnprocessable()
            ->assertJsonPath('message', 'Някои продукти не могат да бъдат поръчани.')
            ->assertJsonPath('errors.lines', [['basket_item_id' => $request->id, 'reason' => 'on_request']]);

        $this->assertSame(0, Order::query()->count());
        $this->assertSame(2, BasketItem::query()->whereIn('id', [$line->id, $request->id])->count());
    }

    public function test_an_archived_product_or_category_is_unavailable(): void
    {
        $archived = $this->line($this->cart(), 'AX-1009', 1);
        $inCategory = $this->line($this->cart(), 'AX-1001', 1);
        $this->product('AX-1009')->update(['is_archived' => true]);
        $this->product('AX-1001')->category->update(['is_archived' => true]);

        $this->checkout()->assertUnprocessable()
            ->assertJsonPath('errors.lines.0.reason', 'unavailable')
            ->assertJsonPath('errors.lines.1.reason', 'unavailable')
            ->assertJsonCount(2, 'errors.lines');
        $this->assertNotNull($archived->id.$inCategory->id);
    }

    public function test_a_removed_choice_reports_options_changed(): void
    {
        $ids = $this->choices('AX-1001', ['32 GB', '512 GB SSD']);
        $line = $this->line($this->cart(), 'AX-1001', 1, $ids);
        ProductOptionChoice::query()->whereKey($ids[0])->delete();

        $this->checkout()->assertUnprocessable()
            ->assertJsonPath('message', 'Опциите на продукта са променени. Изберете ги отново.')
            ->assertJsonPath('errors.lines', [['basket_item_id' => $line->id, 'reason' => 'options_changed']]);
        $this->assertSame(0, Order::query()->count());
    }

    public function test_the_same_idempotency_key_gives_one_order(): void
    {
        $this->line($this->cart(), 'AX-1009', 1);
        $key = (string) Str::uuid();

        $first = $this->checkout([], $key)->assertCreated();
        $second = $this->checkout([], $key)->assertOk();

        $this->assertSame($first->json('data.number'), $second->json('data.number'));
        $this->assertSame(1, Order::query()->count());
    }

    public function test_the_key_is_scoped_to_its_owner_and_expires_after_a_day(): void
    {
        $this->line($this->cart(), 'AX-1009', 1);
        $key = (string) Str::uuid();
        $first = $this->checkout([], $key)->assertCreated();

        // Another guest with the same key does not get this order.
        $this->line($this->basket(BasketKind::Cart, $other = (string) Str::uuid()), 'AX-1009', 1);
        $stranger = $this->withCredentials()->withCookie(config('shop.guest_cookie.name'), $other)
            ->postJson('/api/checkout', $this->form(), ['Idempotency-Key' => $key]);
        $this->assertNotSame($first->json('data.number'), $stranger->json('data.number'));
        $stranger->assertCreated();
        $this->assertSame(2, Order::query()->count());

        // After 24 hours the key no longer matches: the cart is empty, so the retry is refused.
        Order::query()->where('number', $first->json('data.number'))->update(['created_at' => now()->subHours(25)]);
        $this->checkout([], $key)->assertUnprocessable();
    }

    public function test_a_second_submit_of_the_service_with_the_same_key_returns_the_first_order(): void
    {
        $this->line($this->cart(), 'AX-1009', 1);
        $owner = BasketOwner::forGuest($this->token);
        $data = CheckoutData::fromValidated($this->form(['delivery_method' => 'delivery']));
        $key = (string) Str::uuid();

        $a = app(OrderPlacer::class)->place($owner, $data, $key);
        $b = app(OrderPlacer::class)->place($owner, $data, $key);

        $this->assertTrue($a->wasRecentlyCreated);
        $this->assertFalse($b->wasRecentlyCreated);
        $this->assertSame($a->id, $b->id);
        $this->assertSame(1, Order::query()->count());
    }

    public function test_an_invalid_idempotency_key_is_rejected(): void
    {
        $this->line($this->cart(), 'AX-1009', 1);

        $this->checkout([], 'not-a-uuid')->assertUnprocessable()->assertJsonValidationErrors(['idempotency_key']);
    }

    public function test_a_signed_in_customer_gets_the_order_linked(): void
    {
        $customer = Customer::factory()->create();
        $cart = Basket::create(['customer_id' => $customer->id, 'kind' => 'cart', 'last_activity_at' => now()]);
        $this->line($cart, 'AX-1009', 1);

        $this->actingAs($customer, 'customer')->postJson('/api/checkout', $this->form())->assertCreated();

        $order = Order::query()->firstOrFail();
        $this->assertSame($customer->id, $order->customer_id);
        $this->assertSame(0, $cart->items()->count());
    }

    public function test_terms_must_be_accepted(): void
    {
        $this->line($this->cart(), 'AX-1009', 1);

        $this->checkout(['terms_accepted' => false])->assertUnprocessable()
            ->assertJsonPath('errors.terms_accepted.0', 'Трябва да приемете общите условия.');
        $this->checkout(['terms_accepted' => null])->assertUnprocessable()->assertJsonValidationErrors(['terms_accepted']);
        $this->assertSame(0, Order::query()->count());
    }

    public function test_field_rules(): void
    {
        $this->line($this->cart(), 'AX-1009', 1);

        $this->checkout(['phone' => 'abc'])->assertJsonPath('errors.phone.0', 'Въведете валиден телефон.');
        $this->checkout(['eik' => '12345'])->assertJsonPath('errors.eik.0', 'ЕИК трябва да съдържа 9 или 13 цифри.');
        $this->checkout(['email' => 'nope'])->assertJsonValidationErrors(['email']);
        $this->checkout(['name' => ''])->assertJsonPath('errors.name.0', 'Въведете име и фамилия.');
        $this->checkout(['delivery_method' => 'drone'])->assertJsonValidationErrors(['delivery_method']);
        $this->checkout(['notes' => str_repeat('а', 2001)])->assertJsonValidationErrors(['notes']);
    }

    public function test_the_order_placed_event_fires_once_after_commit(): void
    {
        Event::fake([OrderPlaced::class]);
        $this->line($this->cart(), 'AX-1009', 1);

        $this->checkout()->assertCreated();

        Event::assertDispatchedTimes(OrderPlaced::class, 1);
    }

    public function test_the_confirmation_token_round_trips_and_expires(): void
    {
        $this->line($this->cart(), 'AX-1009', 1);
        $token = $this->checkout()->json('data.confirmation_token');

        $this->getJson("/api/orders/confirmation/{$token}")->assertOk()
            ->assertJsonPath('data.number', Order::query()->firstOrFail()->number);

        $this->getJson('/api/orders/confirmation/garbage')->assertNotFound();

        CarbonImmutable::setTestNow(now()->addHours(2)->addMinute());
        $this->getJson("/api/orders/confirmation/{$token}")->assertNotFound();
        CarbonImmutable::setTestNow();
    }

    public function test_checkout_is_rate_limited_to_ten_a_minute(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->checkout()->assertUnprocessable();
        }

        $this->checkout()->assertStatus(429);
    }

    public function test_a_session_of_a_deleted_customer_counts_as_a_guest(): void
    {
        $customer = Customer::factory()->create();
        $this->line($this->cart(), 'AX-1009', 1);

        // The session still names the customer, but the row is gone (e.g. a reseeded dev database).
        $this->withSession(['login_customer_'.sha1(SessionGuard::class) => $customer->id]);
        $customer->delete();

        $this->checkout()->assertCreated();
        $this->assertNull(Order::query()->firstOrFail()->customer_id);
    }
}
