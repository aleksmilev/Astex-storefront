<?php

namespace App\Services\Pricing;

use App\Enums\DiscountDisplay;
use App\Enums\DiscountKind;

/** A product promotion. `value` is basis points for percent (max 10000) or cents for amount. Dates are Sofia `YYYY-MM-DD`. */
final readonly class Discount
{
    public function __construct(
        public ?DiscountKind $kind,
        public int $value,
        public DiscountDisplay $display = DiscountDisplay::Percent,
        public ?string $startsOn = null,
        public ?string $endsOn = null,
    ) {}

    public static function none(): self
    {
        return new self(null, 0);
    }
}
