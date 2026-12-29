<?php

namespace Database\Factories;

use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Pack;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BasketItem>
 */
class BasketItemFactory extends Factory
{
    public function definition(): array
    {
        return [
            'basket_id' => Basket::factory(),
            'item_type' => BasketItem::TYPE_PRODUCT,
            'product_id' => Product::factory(),
            'pack_id' => null,
            'choice_ids' => [],
            'config_key' => '',
            'qty' => 1,
        ];
    }

    /** @param  list<int>  $choiceIds */
    public function choices(array $choiceIds): static
    {
        sort($choiceIds);

        return $this->state(['choice_ids' => $choiceIds, 'config_key' => implode('-', $choiceIds)]);
    }

    public function forPack(?Pack $pack = null): static
    {
        return $this->state(fn () => [
            'item_type' => BasketItem::TYPE_PACK,
            'product_id' => null,
            'pack_id' => $pack?->id ?? Pack::factory(),
        ]);
    }
}
