<?php

namespace App\Services\Pricing;

use App\Enums\DiscountStatus;
use App\Support\Money;

/** Result of pricing one product: all amounts in cents, excluding VAT unless named otherwise. */
final readonly class ProductPrice
{
    public function __construct(
        public int $regular,
        public DiscountStatus $status,
        public int $savings,
        public int $selling,
        public int $sellingIncVat,
        public string $badge,
    ) {}

    /** @return array{regular: array{ex_vat: int, inc_vat: int}, selling: array{ex_vat: int, inc_vat: int}, status: string, badge: string} */
    public function toArray(): array
    {
        return [
            'regular' => Money::json($this->regular),
            'selling' => Money::json($this->selling),
            'status' => $this->status->value,
            'badge' => $this->badge,
        ];
    }
}
