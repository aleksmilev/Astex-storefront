<?php

namespace Tests\Feature\Baskets;

use App\Enums\BasketKind;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Customer;
use App\Models\Pack;
use App\Models\Product;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class BasketSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_models_cast_kind_and_choice_ids(): void
    {
        $basket = Basket::factory()->kind(BasketKind::Quote)->create();
        $item = BasketItem::factory()->choices([3, 2])->create(['basket_id' => $basket->id, 'qty' => 2]);

        $this->assertSame(BasketKind::Quote, $basket->fresh()->kind);
        $this->assertSame('Запитване', $basket->kind->label());
        $this->assertSame([2, 3], $item->fresh()->choice_ids);
        $this->assertSame('2-3', $item->config_key);
        $this->assertCount(1, $basket->items);
    }

    public function test_one_basket_per_guest_and_kind(): void
    {
        $token = (string) Str::uuid();
        Basket::factory()->forGuest($token)->create();

        $this->expectException(QueryException::class);
        Basket::factory()->forGuest($token)->create();
    }

    public function test_a_guest_may_have_all_three_kinds(): void
    {
        $token = (string) Str::uuid();
        foreach (BasketKind::cases() as $kind) {
            Basket::factory()->forGuest($token)->kind($kind)->create();
        }

        $this->assertSame(3, Basket::where('owner_token', $token)->count());
    }

    public function test_one_basket_per_customer_and_kind(): void
    {
        $customerId = Customer::factory()->create()->id;
        Basket::factory()->forCustomer($customerId)->create();

        $this->expectException(QueryException::class);
        Basket::factory()->forCustomer($customerId)->create();
    }

    public function test_a_basket_needs_an_owner(): void
    {
        $this->expectException(QueryException::class);
        Basket::factory()->create(['owner_token' => null, 'customer_id' => null]);
    }

    public function test_the_same_line_identity_is_unique_but_other_configs_are_not(): void
    {
        $basket = Basket::factory()->create();
        $product = Product::factory()->create();

        BasketItem::factory()->create(['basket_id' => $basket->id, 'product_id' => $product->id, 'config_key' => '1-3']);
        BasketItem::factory()->create(['basket_id' => $basket->id, 'product_id' => $product->id, 'config_key' => '2-3']);

        $this->assertSame(2, $basket->items()->count());

        $this->expectException(QueryException::class);
        BasketItem::factory()->create(['basket_id' => $basket->id, 'product_id' => $product->id, 'config_key' => '1-3']);
    }

    public function test_pack_lines_are_unique_per_pack(): void
    {
        $basket = Basket::factory()->kind(BasketKind::Quote)->create();
        $pack = Pack::factory()->create();

        BasketItem::factory()->forPack($pack)->create(['basket_id' => $basket->id]);

        $this->expectException(QueryException::class);
        BasketItem::factory()->forPack($pack)->create(['basket_id' => $basket->id]);
    }

    public function test_quantity_must_be_between_1_and_999(): void
    {
        $basket = Basket::factory()->create();

        $this->expectException(QueryException::class);
        BasketItem::factory()->create(['basket_id' => $basket->id, 'qty' => 1000]);
    }

    public function test_a_line_references_exactly_one_of_product_or_pack(): void
    {
        $basket = Basket::factory()->create();

        $this->expectException(QueryException::class);
        BasketItem::factory()->create(['basket_id' => $basket->id, 'pack_id' => Pack::factory()->create()->id]);
    }

    public function test_deleting_a_basket_deletes_its_lines_and_deleting_a_product_removes_its_lines(): void
    {
        $basket = Basket::factory()->create();
        $item = BasketItem::factory()->create(['basket_id' => $basket->id]);

        Product::query()->whereKey($item->product_id)->delete();
        $this->assertSame(0, BasketItem::count());

        BasketItem::factory()->create(['basket_id' => $basket->id]);
        $basket->delete();
        $this->assertSame(0, BasketItem::count());
    }
}
