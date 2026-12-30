<?php

namespace Tests\Feature\Orders;

use App\Enums\BasketKind;
use App\Mail\OrderPlacedCustomerMail;
use App\Mail\OrderPlacedShopMail;
use App\Models\Order;
use App\Support\Money;
use App\Support\SofiaDate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Tests\Feature\Baskets\BasketTestCase;

class OrderMailTest extends BasketTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        RateLimiter::clear('checkout');
        config(['shop.notify_email' => 'shop@astex.test']);
    }

    private function place(array $over = []): Order
    {
        $this->line($this->basket(BasketKind::Cart), 'AX-1001', 5, $this->choices('AX-1001', ['32 GB', '512 GB SSD']));
        $this->asGuest()->postJson('/api/checkout', array_merge([
            'name' => 'Иван Петров', 'email' => 'ivan@example.bg', 'phone' => '+359 88 123 4567', 'city' => 'София',
            'address' => 'бул. Витоша 10', 'delivery_method' => 'delivery', 'terms_accepted' => true,
        ], $over))->assertCreated();

        return Order::query()->firstOrFail();
    }

    public function test_both_mails_are_queued_after_checkout(): void
    {
        $order = $this->place();

        Mail::assertQueued(OrderPlacedCustomerMail::class, fn ($m) => $m->hasTo('ivan@example.bg')
            && $m->hasSubject("Поръчка {$order->number} е приета – Astex"));
        Mail::assertQueued(OrderPlacedShopMail::class, fn ($m) => $m->hasTo('shop@astex.test')
            && $m->hasSubject('Нова поръчка '.$order->number.' – Иван Петров, '.Money::format($order->total_cents)));
        Mail::assertQueuedCount(2);
    }

    public function test_no_shop_mail_when_the_notify_address_is_empty(): void
    {
        config(['shop.notify_email' => null]);
        Log::spy();

        $this->place();

        Mail::assertQueued(OrderPlacedCustomerMail::class);
        Mail::assertNotQueued(OrderPlacedShopMail::class);
        Log::shouldHaveReceived('warning')->once();
    }

    public function test_a_refused_order_sends_nothing(): void
    {
        $this->asGuest()->postJson('/api/checkout', [])->assertUnprocessable();

        Mail::assertNothingQueued();
    }

    public function test_the_customer_mail_shows_items_totals_and_delivery_but_no_internal_fields(): void
    {
        $order = $this->place(['company' => 'Алфа ЕООД', 'eik' => '123456789', 'notes' => 'Звънете на входа']);
        $order->update(['admin_note' => 'тайна-бележка', 'proforma_number' => 'PF-77', 'shipment_ref' => 'SHIP-1']);
        $item = $order->items()->firstOrFail();

        $html = (new OrderPlacedCustomerMail($order->fresh()))->render();

        foreach ([
            'Здравейте, Иван Петров,', $order->number, 'от '.SofiaDate::formatDateTime($order->created_at).'.',
            $item->name, 'Памет (RAM): 32 GB', '5 бр.', Money::format($item->unit_cents), Money::format($item->line_cents),
            'Стоки без ДДС', Money::format($order->subtotal_cents), Money::format(590),
            'ДДС 20 %', Money::format($order->vat_cents), 'Общо с ДДС', Money::format($order->total_cents),
            'Доставка до адрес', 'бул. Витоша 10', 'Алфа ЕООД', '123456789', 'Звънете на входа',
            'Какво следва', 'Потвърждаваме наличността и срока.', 'проформа фактура', 'Астекс Технолоджис ЕООД', 'office@astex.example',
        ] as $needle) {
            $this->assertStringContainsString($needle, $html);
        }
        foreach (['тайна-бележка', 'PF-77', 'SHIP-1', $order->idempotency_key ?? 'xx-none', 'owner_token'] as $secret) {
            $this->assertStringNotContainsString($secret, $html);
        }
    }

    public function test_a_pickup_order_says_pickup_with_the_office_address_and_free_delivery(): void
    {
        $order = $this->place(['delivery_method' => 'pickup', 'address' => null]);

        $html = (new OrderPlacedCustomerMail($order))->render();

        $this->assertStringContainsString('Вземане от офис: София, Бизнес парк, сграда 7', $html);
        $this->assertStringContainsString('Безплатно', $html);
        $this->assertStringNotContainsString('Доставка до адрес', $html);
    }

    public function test_the_shop_mail_has_contact_details_and_the_admin_link(): void
    {
        $order = $this->place();

        $html = (new OrderPlacedShopMail($order))->render();

        $this->assertStringContainsString('+359 88 123 4567', $html);
        $this->assertStringContainsString('ivan@example.bg', $html);
        $this->assertStringContainsString('/admin/orders/'.$order->id.'/edit', $html);
        $this->assertStringContainsString(Money::format($order->total_cents), $html);
    }

    public function test_markdown_in_visitor_text_is_escaped(): void
    {
        $order = $this->place(['name' => 'Иван [клик](http://evil.test)', 'notes' => '**bold** <b>x</b>']);

        $html = (new OrderPlacedShopMail($order))->render();

        $this->assertStringNotContainsString('href="http://evil.test"', $html);
        $this->assertStringNotContainsString('<b>x</b>', $html);
    }
}
