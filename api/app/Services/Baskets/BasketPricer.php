<?php

namespace App\Services\Baskets;

use App\Enums\BasketKind;
use App\Enums\CategoryKind;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Product;
use App\Services\Pricing\PriceCalculator;
use App\Support\Money;
use App\Support\SofiaDate;

/**
 * The only place with basket line math (rules 10–13). Segments 12 and 14 call it to snapshot requests and orders.
 *
 * Per line: unit_base = selling price today + the chosen extras; unit = round(unit_base × tier); line = unit × qty.
 * Same arithmetic as CMS.buildOrder in demo/cms-core.js (unitCents = round(price × tierFactor(qty) × 100)).
 */
class BasketPricer
{
    public const NOT_AVAILABLE = 'Продуктът не е наличен.';

    public const ON_REQUEST = 'Продуктът е по заявка. Свържете се с нас за повече информация.';

    public const PACK_NOT_AVAILABLE = 'Пакетът не е наличен.';

    public function __construct(
        private readonly PriceCalculator $calculator,
        private readonly OptionNormalizer $options,
    ) {}

    /** A null basket (the owner never wrote one) prices as an empty list. */
    public function price(?Basket $basket, BasketKind $kind, ?string $today = null): PricedBasket
    {
        if ($basket === null) {
            return new PricedBasket($kind, [], 0, 0, 0, 0);
        }

        $today ??= SofiaDate::today();

        $basket->load([
            'items.product.brand',
            'items.product.category',
            'items.product.images',
            'items.product.optionGroups.choices',
            'items.pack',
        ]);

        $lines = $basket->items->map(fn (BasketItem $item) => $this->priceLine($item, $kind, $today))->all();

        $count = 0;
        $subtotal = 0;
        foreach ($lines as $line) {
            if ($line->available) {
                $count += $line->qty;
            }
            if ($line->isPriced()) {
                $subtotal += $line->pricing->line;
            }
        }

        $vat = Money::mulDiv($subtotal, (int) config('shop.vat_rate_bp'), 10000);

        return new PricedBasket($kind, $lines, $count, $subtotal, $vat, $subtotal + $vat);
    }

    private function priceLine(BasketItem $item, BasketKind $kind, string $today): PricedLine
    {
        if ($item->item_type === BasketItem::TYPE_PACK) {
            $pack = $item->pack;
            $visible = $pack !== null && ! $pack->is_hidden;

            return new PricedLine(
                $item, null, $pack, $item->qty, [], [], '', false,
                $visible, $visible ? null : self::PACK_NOT_AVAILABLE, true, null,
            );
        }

        $product = $item->product;

        if ($product === null || ! self::isVisible($product)) {
            return new PricedLine(
                $item, $product, null, $item->qty, [], [], '', false,
                false, self::NOT_AVAILABLE, false, null,
            );
        }

        $selection = $this->options->normalize($product, $item->choice_ids ?? [], false);
        $stored = array_map('intval', $item->choice_ids ?? []);
        sort($stored);

        $unitBase = $product->price($today)->selling + $selection->extraCents;
        $pricing = $this->calculator->line($unitBase, $item->qty);

        $onRequest = $kind === BasketKind::Cart && ! $product->in_stock;

        return new PricedLine(
            $item, $product, null, $item->qty, $selection->choiceIds, $selection->options, $selection->config,
            $stored !== $selection->choiceIds,
            ! $onRequest, $onRequest ? self::ON_REQUEST : null, true, $pricing,
        );
    }

    /** Same rule as Product::visible(), evaluated on a loaded product. */
    public static function isVisible(Product $product): bool
    {
        $category = $product->category;

        return ! $product->is_archived
            && $category !== null
            && ! $category->is_archived
            && $category->kind === CategoryKind::Listing;
    }
}
