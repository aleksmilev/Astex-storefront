<?php

namespace App\Services\Baskets;

use App\Enums\BasketKind;

/** Lines plus totals. Amounts are integer cents excluding VAT, except `total` which is the grand total with VAT. */
final readonly class PricedBasket
{
    /** @param  list<PricedLine>  $lines */
    public function __construct(
        public BasketKind $kind,
        public array $lines,
        public int $count,
        public int $subtotal,
        public int $vat,
        public int $total,
    ) {}
}
