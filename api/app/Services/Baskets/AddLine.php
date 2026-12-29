<?php

namespace App\Services\Baskets;

/** A request to add a product (with option choices) or a pack to a basket. */
final readonly class AddLine
{
    /** @param  list<int>  $choiceIds */
    public function __construct(
        public ?int $productId = null,
        public ?int $packId = null,
        public array $choiceIds = [],
        public int $qty = 1,
    ) {}
}
