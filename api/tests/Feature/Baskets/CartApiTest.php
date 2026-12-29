<?php

namespace Tests\Feature\Baskets;

use App\Enums\BasketKind;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Pack;
use App\Models\Product;
use Illuminate\Support\Str;

class CartApiTest extends BasketTestCase
{
    private const ON_REQUEST = 'Продуктът е по заявка. Свържете се с нас за повече информация.';

    private function add(array $body)
    {
        return $this->asGuest()->postJson('/api/cart/items', $body);
    }

    private function id(string $sku): int
    {
        return $this->product($sku)->id;
    }

    public function test_adding_a_line_creates_the_basket_issues_the_cookie_and_returns_the_payload(): void
    {
        $response = $this->postJson('/api/cart/items', ['product_id' => $this->id('AX-1009'), 'qty' => 2])
            ->assertCreated()
            ->assertJsonPath('cart.items.0.product.sku', 'AX-1009')
            ->assertJsonPath('cart.items.0.qty', 2)
            ->assertJsonPath('cart.totals.count', 2)
            ->assertJsonPath('quote.items', [])
            ->assertJsonPath('favorites.count', 0);

        $names = array_map(fn ($c) => $c->getName(), $response->headers->getCookies());
        $this->assertContains('astex_guest', $names);
        $this->assertDatabaseCount('baskets', 1);
        $this->assertSame(BasketKind::Cart, Basket::first()->kind);
    }

    public function test_the_same_line_again_sums_the_quantity(): void
    {
        $this->add(['product_id' => $this->id('AX-1009'), 'qty' => 2])->assertCreated();
        $this->add(['product_id' => $this->id('AX-1009'), 'qty' => 3])
            ->assertJsonCount(1, 'cart.items')
            ->assertJsonPath('cart.items.0.qty', 5)
            ->assertJsonPath('cart.items.0.pricing.unit.ex_vat', 11461);
    }

    public function test_the_quantity_is_capped_at_999(): void
    {
        $this->add(['product_id' => $this->id('AX-1009'), 'qty' => 990])->assertCreated();
        $this->add(['product_id' => $this->id('AX-1009'), 'qty' => 50])->assertJsonPath('cart.items.0.qty', 999);
    }

    public function test_different_options_make_separate_lines(): void
    {
        $id = $this->id('AX-1001');
        $this->add(['product_id' => $id, 'choice_ids' => $this->choices('AX-1001', ['32 GB', '512 GB SSD'])])->assertCreated();
        $this->add(['product_id' => $id, 'choice_ids' => $this->choices('AX-1001', ['16 GB', '512 GB SSD'])])
            ->assertJsonCount(2, 'cart.items');
    }

    public function test_missing_groups_default_to_the_first_choice(): void
    {
        $this->add(['product_id' => $this->id('AX-1001'), 'choice_ids' => $this->choices('AX-1001', ['1 TB SSD'])])
            ->assertCreated()
            ->assertJsonPath('cart.items.0.options.0.choice', '16 GB')
            ->assertJsonPath('cart.items.0.options.1.choice', '1 TB SSD')
            ->assertJsonPath('cart.items.0.options_changed', false);

        // Same effective configuration as sending both choices explicitly: one line.
        $this->add(['product_id' => $this->id('AX-1001'), 'choice_ids' => $this->choices('AX-1001', ['16 GB', '1 TB SSD'])])
            ->assertJsonCount(1, 'cart.items')
            ->assertJsonPath('cart.items.0.qty', 2);
    }

    public function test_a_product_without_options_defaults_to_no_choices(): void
    {
        $this->add(['product_id' => $this->id('AX-1009')])->assertCreated()->assertJsonPath('cart.items.0.choice_ids', []);
    }

    public function test_an_on_request_product_is_refused_with_the_exact_message(): void
    {
        $this->add(['product_id' => $this->id('AX-1008')])
            ->assertStatus(422)
            ->assertExactJson(['message' => self::ON_REQUEST, 'errors' => ['product_id' => [self::ON_REQUEST]]]);

        $this->assertDatabaseCount('basket_items', 0);
    }

    public function test_an_archived_product_is_refused(): void
    {
        $this->product('AX-1009')->update(['is_archived' => true]);

        $this->add(['product_id' => $this->id('AX-1009')])
            ->assertStatus(422)
            ->assertJsonPath('errors.product_id.0', 'Продуктът не е наличен.');
    }

    public function test_an_unknown_product_is_refused(): void
    {
        $this->add(['product_id' => 999999])->assertStatus(422)->assertJsonPath('message', 'Продуктът не е наличен.');
    }

    public function test_a_pack_cannot_go_into_the_cart(): void
    {
        $this->add(['pack_id' => Pack::query()->firstOrFail()->id])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Пакетите се добавят само в запитване за оферта.');
    }

    public function test_a_choice_from_another_product_is_refused(): void
    {
        $foreign = $this->choices('AX-1001', ['32 GB']);

        $this->add(['product_id' => $this->id('AX-1009'), 'choice_ids' => $foreign])
            ->assertStatus(422)
            ->assertJsonPath('errors.choice_ids.0', 'Невалидна опция за този продукт.');
    }

    public function test_two_choices_of_one_group_are_refused(): void
    {
        $this->add(['product_id' => $this->id('AX-1001'), 'choice_ids' => $this->choices('AX-1001', ['16 GB', '32 GB'])])
            ->assertStatus(422)
            ->assertJsonPath('errors.choice_ids.0', 'Невалидна опция за този продукт.');
    }

    public function test_a_refused_add_creates_no_basket_line(): void
    {
        $this->add(['product_id' => $this->id('AX-1009'), 'choice_ids' => [999999]])->assertStatus(422);

        $this->assertDatabaseCount('basket_items', 0);
    }

    public function test_quantity_bounds(): void
    {
        $id = $this->id('AX-1009');

        $this->add(['product_id' => $id, 'qty' => 0])->assertStatus(422)->assertJsonValidationErrors('qty');
        $this->add(['product_id' => $id, 'qty' => 1000])->assertStatus(422)->assertJsonValidationErrors('qty');
        $this->add(['product_id' => $id, 'qty' => 999])->assertCreated();
    }

    public function test_product_id_is_required(): void
    {
        $this->add([])->assertStatus(422)->assertJsonValidationErrors('product_id');
    }

    public function test_patch_sets_the_quantity_and_the_tier_follows(): void
    {
        $this->add(['product_id' => $this->id('AX-1009'), 'qty' => 1]);
        $itemId = BasketItem::first()->id;

        $this->asGuest()->patchJson("/api/cart/items/$itemId", ['qty' => 10])
            ->assertOk()
            ->assertJsonPath('cart.items.0.qty', 10)
            ->assertJsonPath('cart.items.0.pricing.tier_factor_bp', 9500)
            ->assertJsonPath('cart.items.0.pricing.unit.ex_vat', 11224);
    }

    public function test_patch_with_a_bad_quantity_is_422(): void
    {
        $this->add(['product_id' => $this->id('AX-1009')]);
        $itemId = BasketItem::first()->id;

        $this->asGuest()->patchJson("/api/cart/items/$itemId", ['qty' => 0])->assertStatus(422)->assertJsonValidationErrors('qty');
        $this->asGuest()->patchJson("/api/cart/items/$itemId", [])->assertStatus(422);
    }

    public function test_delete_removes_the_line(): void
    {
        $this->add(['product_id' => $this->id('AX-1009')]);
        $itemId = BasketItem::first()->id;

        $this->asGuest()->deleteJson("/api/cart/items/$itemId")
            ->assertOk()
            ->assertJsonPath('cart.items', [])
            ->assertJsonPath('cart.totals.count', 0);
    }

    public function test_another_owners_items_are_404(): void
    {
        $other = $this->basket(BasketKind::Cart, (string) Str::uuid());
        $item = $this->line($other, 'AX-1009');

        $this->add(['product_id' => $this->id('AX-1001')]); // I have a cart too

        $this->asGuest()->patchJson("/api/cart/items/{$item->id}", ['qty' => 3])->assertNotFound();
        $this->asGuest()->deleteJson("/api/cart/items/{$item->id}")->assertNotFound();
        $this->assertSame(1, $item->fresh()->qty);
    }

    public function test_an_item_of_my_quote_is_not_reachable_through_the_cart(): void
    {
        $item = $this->line($this->basket(BasketKind::Quote), 'AX-1009');

        $this->asGuest()->deleteJson("/api/cart/items/{$item->id}")->assertNotFound();
    }

    public function test_patch_without_any_basket_is_404(): void
    {
        $this->patchJson('/api/cart/items/1', ['qty' => 2])->assertNotFound();
    }

    public function test_the_101st_line_is_refused(): void
    {
        $cart = $this->basket(BasketKind::Cart);
        Product::factory()->count(100)->create()->each(
            fn (Product $p) => BasketItem::create([
                'basket_id' => $cart->id, 'item_type' => 'product', 'product_id' => $p->id, 'config_key' => '', 'qty' => 1,
            ]),
        );

        $this->add(['product_id' => $this->id('AX-1009')])
            ->assertStatus(422)
            ->assertJsonPath('errors.product_id.0', 'Списъкът може да съдържа най-много 100 артикула.');

        // Raising the quantity of an existing line is still fine at the cap.
        $existing = $cart->items()->first();
        $this->asGuest()->patchJson("/api/cart/items/{$existing->id}", ['qty' => 2])->assertOk();
    }

    public function test_the_sixty_first_write_in_a_minute_returns_429_with_the_message(): void
    {
        for ($i = 0; $i < 60; $i++) {
            $this->deleteJson('/api/cart/items/1')->assertNotFound();
        }

        $this->deleteJson('/api/cart/items/1')
            ->assertStatus(429)
            ->assertJsonPath('message', 'Твърде много заявки. Опитайте отново след малко.');
    }

    public function test_reads_are_not_rate_limited_by_the_basket_limiter(): void
    {
        for ($i = 0; $i < 61; $i++) {
            $this->deleteJson('/api/cart/items/1');
        }

        $this->getJson('/api/baskets')->assertOk();
    }
}
