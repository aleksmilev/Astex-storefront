<?php

namespace Tests\Feature\Baskets;

use App\Enums\BasketKind;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Pack;
use App\Models\Product;

class QuoteAndFavoritesApiTest extends BasketTestCase
{
    private function quote(array $body)
    {
        return $this->asGuest()->postJson('/api/quote/items', $body);
    }

    private function id(string $sku): int
    {
        return $this->product($sku)->id;
    }

    public function test_an_on_request_product_can_be_quoted(): void
    {
        $this->quote(['product_id' => $this->id('AX-1008')])
            ->assertCreated()
            ->assertJsonPath('quote.items.0.product.sku', 'AX-1008')
            ->assertJsonPath('quote.items.0.available', true)
            ->assertJsonPath('quote.totals.subtotal.ex_vat', 27900)
            ->assertJsonPath('cart.items', []);
    }

    public function test_a_pack_twice_gives_one_line_with_qty_2_and_no_pricing(): void
    {
        $pack = Pack::query()->visible()->ordered()->firstOrFail();

        $this->quote(['pack_id' => $pack->id])->assertCreated();
        $this->quote(['pack_id' => $pack->id])
            ->assertJsonCount(1, 'quote.items')
            ->assertJsonPath('quote.items.0.type', 'pack')
            ->assertJsonPath('quote.items.0.qty', 2)
            ->assertJsonPath('quote.items.0.pricing', null)
            ->assertJsonPath('quote.items.0.pack.title', $pack->title);
    }

    public function test_a_hidden_pack_is_refused(): void
    {
        $pack = Pack::query()->firstOrFail();
        $pack->update(['is_hidden' => true]);

        $this->quote(['pack_id' => $pack->id])
            ->assertStatus(422)
            ->assertJsonPath('errors.pack_id.0', 'Пакетът не е наличен.');
    }

    public function test_exactly_one_of_product_or_pack_is_required(): void
    {
        $this->quote([])->assertStatus(422)->assertJsonPath('message', 'Посочете продукт или пакет.');
        $this->quote(['product_id' => $this->id('AX-1009'), 'pack_id' => Pack::query()->firstOrFail()->id])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Посочете продукт или пакет.');
    }

    public function test_options_are_not_allowed_on_a_pack(): void
    {
        $this->quote(['pack_id' => Pack::query()->firstOrFail()->id, 'choice_ids' => $this->choices('AX-1001', ['32 GB'])])
            ->assertStatus(422)
            ->assertJsonPath('errors.choice_ids.0', 'Невалидна опция за този продукт.');
    }

    public function test_quote_options_follow_the_cart_rules(): void
    {
        $ids = $this->choices('AX-1001', ['32 GB', '512 GB SSD']);

        $this->quote(['product_id' => $this->id('AX-1001'), 'choice_ids' => $ids])
            ->assertCreated()
            ->assertJsonPath('quote.items.0.config', '32 GB / 512 GB SSD');
        $this->quote(['product_id' => $this->id('AX-1001'), 'choice_ids' => $ids, 'qty' => 4])
            ->assertJsonPath('quote.items.0.qty', 5)
            ->assertJsonPath('quote.items.0.pricing.unit.ex_vat', 73623);
    }

    public function test_an_archived_product_cannot_be_quoted(): void
    {
        $this->product('AX-1009')->update(['is_archived' => true]);

        $this->quote(['product_id' => $this->id('AX-1009')])->assertStatus(422)->assertJsonPath('message', 'Продуктът не е наличен.');
    }

    public function test_quote_totals_exclude_the_pack(): void
    {
        $this->quote(['pack_id' => Pack::query()->visible()->firstOrFail()->id]);
        $this->quote(['product_id' => $this->id('AX-1009'), 'qty' => 5])
            ->assertJsonPath('quote.totals.count', 6)
            ->assertJsonPath('quote.totals.subtotal.ex_vat', 57305)
            ->assertJsonPath('quote.totals.vat.ex_vat', 11461)
            ->assertJsonPath('quote.totals.total.inc_vat', 68766);
    }

    public function test_quote_patch_and_delete_and_isolation_from_the_cart(): void
    {
        $this->quote(['product_id' => $this->id('AX-1009')]);
        $item = BasketItem::first();

        $this->asGuest()->patchJson("/api/quote/items/{$item->id}", ['qty' => 3])->assertOk()->assertJsonPath('quote.items.0.qty', 3);
        $this->asGuest()->deleteJson("/api/cart/items/{$item->id}")->assertNotFound();
        $this->asGuest()->deleteJson("/api/quote/items/{$item->id}")->assertOk()->assertJsonPath('quote.items', []);
    }

    public function test_the_quote_line_cap_applies(): void
    {
        $quote = $this->basket(BasketKind::Quote);
        $this->fillerProducts(100)->each(
            fn ($p) => BasketItem::create(['basket_id' => $quote->id, 'item_type' => 'product', 'product_id' => $p->id, 'config_key' => '', 'qty' => 1]),
        );

        $this->quote(['pack_id' => Pack::query()->visible()->firstOrFail()->id])
            ->assertStatus(422)
            ->assertJsonPath('errors.pack_id.0', 'Списъкът може да съдържа най-много 100 артикула.');
    }

    public function test_favorites_add_returns_a_card_and_the_count(): void
    {
        $this->asGuest()->postJson('/api/favorites/'.$this->id('AX-1001'))
            ->assertOk()
            ->assertJsonPath('favorites.count', 1)
            ->assertJsonPath('favorites.items.0.sku', 'AX-1001');

        $this->asGuest()->getJson('/api/baskets')->assertJsonPath('favorites.count', 1);
    }

    public function test_favorites_add_and_remove_are_idempotent(): void
    {
        $id = $this->id('AX-1001');

        $this->asGuest()->postJson("/api/favorites/$id")->assertOk();
        $this->asGuest()->postJson("/api/favorites/$id")->assertOk()->assertJsonPath('favorites.count', 1);
        $this->assertSame(1, BasketItem::count());

        $this->asGuest()->deleteJson("/api/favorites/$id")->assertOk()->assertJsonPath('favorites.count', 0);
        $this->asGuest()->deleteJson("/api/favorites/$id")->assertOk()->assertJsonPath('favorites.count', 0);
    }

    public function test_removing_a_favorite_without_any_basket_creates_nothing_and_sets_no_cookie(): void
    {
        $response = $this->deleteJson('/api/favorites/'.$this->id('AX-1001'))->assertOk();

        $this->assertDatabaseCount('baskets', 0);
        $this->assertEmpty($response->headers->getCookies());
    }

    public function test_an_invisible_product_cannot_be_favorited(): void
    {
        $this->product('AX-1009')->update(['is_archived' => true]);

        $this->asGuest()->postJson('/api/favorites/'.$this->id('AX-1009'))
            ->assertStatus(422)
            ->assertJsonPath('message', 'Продуктът не е наличен.');
        $this->asGuest()->postJson('/api/favorites/999999')->assertStatus(422);
    }

    public function test_an_invisible_favorite_is_neither_returned_nor_counted(): void
    {
        $id = $this->id('AX-1009');
        $this->asGuest()->postJson("/api/favorites/$id")->assertOk();
        $this->product('AX-1009')->update(['is_archived' => true]);

        $this->asGuest()->getJson('/api/baskets')->assertJsonPath('favorites.count', 0)->assertJsonPath('favorites.items', []);
        // The row stays, so it comes back if the product is restored.
        $this->assertSame(1, BasketItem::count());
    }

    public function test_favorites_do_not_touch_the_cart(): void
    {
        $this->asGuest()->postJson('/api/favorites/'.$this->id('AX-1001'))
            ->assertJsonPath('cart.items', [])
            ->assertJsonPath('cart.totals.count', 0);

        $this->assertSame(['favorites'], Basket::pluck('kind')->map->value->all());
    }

    public function test_favorites_have_their_own_basket_per_guest(): void
    {
        $this->asGuest()->postJson('/api/favorites/'.$this->id('AX-1001'));
        $this->asGuest()->postJson('/api/cart/items', ['product_id' => $this->id('AX-1009')]);

        $this->assertSame(2, Basket::where('owner_token', $this->token)->count());
    }
}
