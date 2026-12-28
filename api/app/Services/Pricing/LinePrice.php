<?php

namespace App\Services\Pricing;

/** One cart/quote/order line: `unitBase` is selling price plus option extras, before the quantity tier. */
final readonly class LinePrice
{
    public function __construct(
        public int $unitBase,
        public int $tierBp,
        public int $unit,
        public int $qty,
        public int $line,
    ) {}
}
