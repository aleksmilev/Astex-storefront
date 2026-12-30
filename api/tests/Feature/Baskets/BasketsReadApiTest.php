<?php

namespace Tests\Feature\Baskets;

use App\Enums\BasketKind;
use App\Models\BasketItem;
use App\Models\Pack;

class BasketsReadApiTest extends BasketTestCase
{
    public function test_an_unknown_owner_gets_empty_baskets_and_no_cookie_and_nothing_is_created(): void
    {
        $response = $this->getJson('/api/baskets')->assertOk();

        $response->assertExactJson([
            'cart' => ['kind' => 'cart', 'items' => [], 'totals' => [
                'count' => 0, 'subtotal' => ['ex_vat' => 0], 'vat' => ['ex_vat' => 0], 'total' => ['inc_vat' => 0],
            ]],
            'quote' => ['kind' => 'quote', 'items' => [], 'totals' => [
                'count' => 0, 'subtotal' => ['ex_vat' => 0], 'vat' => ['ex_vat' => 0], 'total' => ['inc_vat' => 0],
            ]],
            'favorites' => ['items' => [], 'count' => 0],
        ]);
        $this->assertEmpty($response->headers->getCookies());
        $this->assertDatabaseCount('baskets', 0);
    }

    public function test_the_payload_shape(): void
    {
        $ids = $this->choices('AX-1001', ['32 GB', '512 GB SSD']);
        $cart = $this->basket(BasketKind::Cart);
        $this->line($cart, 'AX-1001', 5, $ids);
        $this->line($cart, 'AX-1009', 1);
        $this->product('AX-1009')->update(['is_archived' => true]);

        $quote = $this->basket(BasketKind::Quote);
        $pack = Pack::query()->visible()->ordered()->firstOrFail();
        BasketItem::create(['basket_id' => $quote->id, 'item_type' => 'pack', 'pack_id' => $pack->id, 'config_key' => '', 'qty' => 1]);

        $json = $this->asGuest()->getJson('/api/baskets')->assertOk()->json();

        $line = $json['cart']['items'][0];
        $this->assertSame('product', $line['type']);
        $this->assertSame('AX-1001', $line['product']['sku']);
        $this->assertSame('lenovo-thinkpad-e16-gen-2-16-ax-1001', $line['product']['slug']);
        $this->assertSame('Lenovo', $line['product']['brand']);
        $this->assertSame('Core Ultra 5 125U · 16 GB RAM · 512 GB SSD · Windows 11 Pro', $line['product']['short_spec']);
        $this->assertTrue($line['product']['in_stock']);
        $this->assertArrayHasKey('thumb', $line['product']['image']);
        $this->assertNull($line['pack']);
        $this->assertSame(5, $line['qty']);
        $this->assertSame($ids, $line['choice_ids']);
        $this->assertSame([
            ['group' => 'Памет (RAM)', 'choice' => '32 GB', 'extra_cents' => 7000],
            ['group' => 'Диск', 'choice' => '512 GB SSD', 'extra_cents' => 0],
        ], $line['options']);
        $this->assertSame('32 GB / 512 GB SSD', $line['config']);
        $this->assertFalse($line['options_changed']);
        $this->assertTrue($line['available']);
        $this->assertNull($line['unavailable_reason']);
        $this->assertSame([
            'unit_base' => ['ex_vat' => 75900, 'inc_vat' => 91080],
            'tier_factor_bp' => 9700,
            'unit' => ['ex_vat' => 73623, 'inc_vat' => 88348],
            'line' => ['ex_vat' => 368115, 'inc_vat' => 441738],
        ], $line['pricing']);

        $gone = $json['cart']['items'][1];
        $this->assertFalse($gone['available']);
        $this->assertSame('Продуктът не е наличен.', $gone['unavailable_reason']);
        $this->assertNull($gone['pricing']);
        $this->assertNull($gone['product']['slug']);
        $this->assertSame('AX-1009', $gone['product']['sku']);
        $this->assertFalse($gone['product']['in_stock']);
        $this->assertNull($gone['product']['image']);

        $this->assertSame([
            'count' => 5,
            'subtotal' => ['ex_vat' => 368115],
            'vat' => ['ex_vat' => 73623],
            'total' => ['inc_vat' => 441738],
        ], $json['cart']['totals']);

        $packLine = $json['quote']['items'][0];
        $this->assertSame('pack', $packLine['type']);
        $this->assertNull($packLine['product']);
        $this->assertSame(['id' => $pack->id, 'title' => $pack->title, 'seats' => $pack->seats], $packLine['pack']);
        $this->assertNull($packLine['pricing']);
        $this->assertSame(1, $json['quote']['totals']['count']);
        $this->assertSame(0, $json['quote']['totals']['subtotal']['ex_vat']);
    }

    public function test_favorites_are_cards_and_hide_invisible_products(): void
    {
        $fav = $this->basket(BasketKind::Favorites);
        $this->line($fav, 'AX-1001');
        $this->line($fav, 'AX-1009');
        $this->product('AX-1009')->update(['is_archived' => true]);

        $json = $this->asGuest()->getJson('/api/baskets')->assertOk()->json('favorites');

        $this->assertSame(1, $json['count']);
        $this->assertSame('AX-1001', $json['items'][0]['sku']);
        $this->assertArrayHasKey('price', $json['items'][0]);
        $this->assertArrayHasKey('has_options', $json['items'][0]);
    }

    public function test_a_hidden_favorite_stays_stored_and_comes_back_when_the_product_is_restored(): void
    {
        $fav = $this->basket(BasketKind::Favorites);
        $this->line($fav, 'AX-1001');
        $this->line($fav, 'AX-1009');
        $product = $this->product('AX-1009');

        $product->update(['is_archived' => true]);
        $this->asGuest()->getJson('/api/baskets')->assertOk()->assertJsonPath('favorites.count', 1);
        $this->assertSame(2, $fav->items()->count());

        $product->update(['is_archived' => false]);
        $json = $this->asGuest()->getJson('/api/baskets')->assertOk()->json('favorites');
        $this->assertSame(2, $json['count']);
        $this->assertEqualsCanonicalizing(['AX-1001', 'AX-1009'], array_column($json['items'], 'sku'));
    }

    public function test_the_cart_count_leaves_out_unavailable_lines(): void
    {
        $cart = $this->basket(BasketKind::Cart);
        $this->line($cart, 'AX-1001', qty: 2);
        $this->line($cart, 'AX-1009', qty: 3);
        $this->product('AX-1009')->update(['is_archived' => true]);

        $json = $this->asGuest()->getJson('/api/baskets')->assertOk()->json('cart');

        $this->assertCount(2, $json['items']);
        $this->assertSame(2, $json['totals']['count']);
    }

    public function test_another_guests_baskets_are_not_visible(): void
    {
        $this->line($this->basket(BasketKind::Cart), 'AX-1001');

        $this->withCredentials()->withCookie('astex_guest', '3f2c7a8e-5b1d-4c9e-8a46-0d1b2c3d4e5f')->getJson('/api/baskets')
            ->assertOk()
            ->assertJsonPath('cart.totals.count', 0);
    }

    public function test_the_response_is_not_cacheable(): void
    {
        $this->getJson('/api/baskets')->assertHeader('Cache-Control', 'no-store, private');
    }
}
