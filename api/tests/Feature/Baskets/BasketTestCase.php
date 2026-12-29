<?php

namespace Tests\Feature\Baskets;

use App\Enums\BasketKind;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Product;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

/** Basket tests on the seeded demo catalog (AX-1001 has options, AX-1008 is on request, AX-1009 has a promotion). */
abstract class BasketTestCase extends TestCase
{
    use SeedsDemoCatalog;

    protected string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->token = (string) Str::uuid();
    }

    protected function product(string $sku): Product
    {
        return Product::query()->where('sku', $sku)->firstOrFail();
    }

    /** @return list<int> ids of the choices with the given labels, e.g. ['32 GB', '512 GB SSD'] */
    protected function choices(string $sku, array $labels): array
    {
        $ids = [];
        foreach ($this->product($sku)->optionGroups()->with('choices')->get() as $group) {
            foreach ($group->choices as $choice) {
                if (in_array($choice->label, $labels, true)) {
                    $ids[] = $choice->id;
                }
            }
        }
        sort($ids);

        return $ids;
    }

    protected function basket(BasketKind $kind, ?string $token = null): Basket
    {
        return Basket::query()->firstOrCreate(
            ['owner_token' => $token ?? $this->token, 'kind' => $kind->value],
            ['last_activity_at' => now()],
        );
    }

    /** @param  list<int>  $choiceIds */
    protected function line(Basket $basket, string $sku, int $qty = 1, array $choiceIds = []): BasketItem
    {
        sort($choiceIds);

        return BasketItem::create([
            'basket_id' => $basket->id,
            'item_type' => BasketItem::TYPE_PRODUCT,
            'product_id' => $this->product($sku)->id,
            'choice_ids' => $choiceIds,
            'config_key' => implode('-', $choiceIds),
            'qty' => $qty,
        ]);
    }

    /** Extra visible products with SKUs that cannot collide with the demo catalog (the factory's random AX-#### can). */
    protected function fillerProducts(int $count): Collection
    {
        return Product::factory()
            ->count($count)
            ->sequence(fn ($s) => ['sku' => 'ZZ-'.$s->index, 'slug' => 'filler-zz-'.$s->index])
            ->create();
    }

    protected function asGuest(): static
    {
        // JSON requests only carry the default cookies after withCredentials().
        return $this->withCredentials()->withCookie(config('shop.guest_cookie.name'), $this->token);
    }
}
