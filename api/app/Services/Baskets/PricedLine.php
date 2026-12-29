<?php

namespace App\Services\Baskets;

use App\Models\BasketItem;
use App\Models\Pack;
use App\Models\Product;
use App\Services\Pricing\LinePrice;

/** One basket line after live pricing. `pricing` is null for packs and unavailable products. */
final readonly class PricedLine
{
    /**
     * @param  list<array{group: string, choice: string, extra_cents: int}>  $options
     * @param  list<int>  $choiceIds
     */
    public function __construct(
        public BasketItem $item,
        public ?Product $product,
        public ?Pack $pack,
        public int $qty,
        public array $choiceIds,
        public array $options,
        public string $config,
        public bool $optionsChanged,
        public bool $available,
        public ?string $unavailableReason,
        public bool $productVisible,
        public ?LinePrice $pricing,
    ) {}

    /** True when this line counts towards totals: available and priced. */
    public function isPriced(): bool
    {
        return $this->available && $this->pricing !== null;
    }
}
