<?php

namespace App\Services\Pricing;

final readonly class Totals
{
    public function __construct(
        public int $subtotal,
        public int $shipping,
        public int $vat,
        public int $total,
        public int $vatRateBp,
    ) {}
}
