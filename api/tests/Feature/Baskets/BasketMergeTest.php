<?php

namespace Tests\Feature\Baskets;

use App\Enums\BasketKind;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Customer;
use App\Models\Pack;
use App\Services\Baskets\BasketMergeService;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class BasketMergeTest extends BasketTestCase
{
    private int $customerId;

    protected function setUp(): void
    {
        parent::setUp();
        $this->customerId = Customer::factory()->create()->id;
    }

    private function customerBasket(BasketKind $kind): Basket
    {
        return Basket::query()->firstOrCreate(
            ['customer_id' => $this->customerId, 'kind' => $kind->value],
            ['last_activity_at' => now()],
        );
    }

    private function customerLine(BasketKind $kind, string $sku, int $qty = 1, array $choiceIds = []): BasketItem
    {
        return $this->line($this->customerBasket($kind), $sku, $qty, $choiceIds);
    }

    private function merge()
    {
        return app(BasketMergeService::class)->merge($this->token, $this->customerId);
    }

    public function test_identical_lines_are_summed(): void
    {
        $this->customerLine(BasketKind::Cart, 'AX-1009', 2);
        $this->line($this->basket(BasketKind::Cart), 'AX-1009', 4);

        $result = $this->merge();

        $items = $this->customerBasket(BasketKind::Cart)->items;
        $this->assertCount(1, $items);
        $this->assertSame(6, $items[0]->qty);
        $this->assertSame(1, $result->merged);
        $this->assertSame(0, $result->moved);
    }

    public function test_the_summed_quantity_is_capped_at_999(): void
    {
        $this->customerLine(BasketKind::Cart, 'AX-1009', 990);
        $this->line($this->basket(BasketKind::Cart), 'AX-1009', 50);

        $this->merge();

        $this->assertSame(999, $this->customerBasket(BasketKind::Cart)->items()->first()->qty);
    }

    public function test_the_same_product_with_other_options_is_a_different_line(): void
    {
        $this->customerLine(BasketKind::Cart, 'AX-1001', 1, $this->choices('AX-1001', ['16 GB', '512 GB SSD']));
        $this->line($this->basket(BasketKind::Cart), 'AX-1001', 2, $this->choices('AX-1001', ['32 GB', '512 GB SSD']));

        $result = $this->merge();

        $this->assertCount(2, $this->customerBasket(BasketKind::Cart)->items);
        $this->assertSame(1, $result->moved);
    }

    public function test_distinct_lines_and_pack_lines_move_over(): void
    {
        $this->customerLine(BasketKind::Quote, 'AX-1001');
        $guest = $this->basket(BasketKind::Quote);
        $this->line($guest, 'AX-1009', 3);
        BasketItem::create(['basket_id' => $guest->id, 'item_type' => 'pack', 'pack_id' => Pack::query()->firstOrFail()->id, 'config_key' => '', 'qty' => 2]);

        $result = $this->merge();

        $this->assertCount(3, $this->customerBasket(BasketKind::Quote)->items);
        $this->assertSame(2, $result->moved);
    }

    public function test_favorites_are_a_union_without_duplicates(): void
    {
        $this->customerLine(BasketKind::Favorites, 'AX-1001');
        $guest = $this->basket(BasketKind::Favorites);
        $this->line($guest, 'AX-1001');
        $this->line($guest, 'AX-1009');

        $this->merge();

        $items = $this->customerBasket(BasketKind::Favorites)->items;
        $this->assertCount(2, $items);
        $this->assertSame([1, 1], $items->pluck('qty')->all());
    }

    public function test_guest_baskets_are_deleted_afterwards(): void
    {
        $this->line($this->basket(BasketKind::Cart), 'AX-1009');
        $this->line($this->basket(BasketKind::Favorites), 'AX-1001');

        $this->merge();

        $this->assertSame(0, Basket::where('owner_token', $this->token)->count());
        $this->assertSame(2, BasketItem::count());
    }

    public function test_a_customer_without_baskets_gets_them_created_only_for_kinds_the_guest_had(): void
    {
        $this->line($this->basket(BasketKind::Cart), 'AX-1009');

        $this->merge();

        $this->assertSame(['cart'], Basket::where('customer_id', $this->customerId)->get()->map(fn ($b) => $b->kind->value)->all());
    }

    public function test_merging_a_token_without_baskets_does_nothing(): void
    {
        $result = $this->merge();

        $this->assertSame([0, 0, 0], [$result->moved, $result->merged, $result->dropped]);
        $this->assertDatabaseCount('baskets', 0);
    }

    public function test_the_line_cap_drops_the_overflow_and_logs_it(): void
    {
        Log::spy();

        $customer = $this->customerBasket(BasketKind::Cart);
        $this->fillerProducts(99)->each(
            fn ($p) => BasketItem::create(['basket_id' => $customer->id, 'item_type' => 'product', 'product_id' => $p->id, 'config_key' => '', 'qty' => 1]),
        );
        $guest = $this->basket(BasketKind::Cart);
        $this->line($guest, 'AX-1009');
        $this->line($guest, 'AX-1001');

        $result = $this->merge();

        $this->assertSame(1, $result->moved);
        $this->assertSame(1, $result->dropped);
        $this->assertSame(100, $customer->items()->count());
        $this->assertSame(0, Basket::where('owner_token', $this->token)->count());
        Log::shouldHaveReceived('info')->once();
    }

    public function test_another_guests_baskets_are_untouched(): void
    {
        $other = (string) Str::uuid();
        $this->line($this->basket(BasketKind::Cart, $other), 'AX-1009');
        $this->line($this->basket(BasketKind::Cart), 'AX-1001');

        $this->merge();

        $this->assertSame(1, Basket::where('owner_token', $other)->count());
    }
}
