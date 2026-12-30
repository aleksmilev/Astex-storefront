<?php

namespace App\Services\Inquiries;

use App\Models\Inquiry;
use App\Models\InquiryItem;
use App\Services\Pricing\PriceCalculator;

/**
 * Indicative values of a quote inquiry (rule 9), the same tier math as the cart: per line
 * round(unit_base × tier factor) × qty. Packs and lines without a price are "по оферта" and not counted.
 * Used by the emails and the admin detail.
 */
class InquiryValue
{
    public function __construct(private readonly PriceCalculator $calculator) {}

    /**
     * One entry per item, in order. `line` is null for "по оферта".
     *
     * @return list<array{item: InquiryItem, unit: ?int, line: ?int}>
     */
    public function lines(Inquiry $inquiry): array
    {
        return $inquiry->items->map(function (InquiryItem $item): array {
            if ($item->unit_base_cents === null) {
                return ['item' => $item, 'unit' => null, 'line' => null];
            }

            $price = $this->calculator->line($item->unit_base_cents, $item->qty);

            return ['item' => $item, 'unit' => $price->unit, 'line' => $price->line];
        })->all();
    }

    /** Σ of the priced lines, excluding VAT, in cents. */
    public function total(Inquiry $inquiry): int
    {
        return (int) array_sum(array_map(fn (array $row) => $row['line'] ?? 0, $this->lines($inquiry)));
    }
}
