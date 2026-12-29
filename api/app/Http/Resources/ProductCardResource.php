<?php

namespace App\Http\Resources;

use App\Enums\DiscountStatus;
use App\Models\Product;
use App\Models\ProductImage;
use App\Services\Pricing\ProductPrice;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The binding Card shape (segment 05). Expects `brand`, `category` and `images` loaded and a `has_options` flag;
 * CardLoader prepares all of that, plus the pricing for Sofia today in `card_price`.
 *
 * @mixin Product
 */
class ProductCardResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var Product $p */
        $p = $this->resource;
        $price = $p->getAttribute('card_price') ?? $p->price();

        return [
            'id' => $p->id,
            'sku' => $p->sku,
            'slug' => $p->slug,
            'name' => $p->name,
            'brand' => $p->brand ? ['name' => $p->brand->name, 'slug' => $p->brand->slug] : null,
            'category' => ['name' => $p->category->name, 'slug' => $p->category->slug],
            'short_spec' => $p->shortSpec(),
            'in_stock' => $p->in_stock,
            'price' => self::priceBlock($price),
            'has_options' => (bool) ($p->getAttribute('has_options') ?? $p->optionGroups()->exists()),
            'image' => self::imageBlock($p->mainImage()),
        ];
    }

    /** @return array{selling: array{ex_vat: int, inc_vat: int}, regular: array{ex_vat: int, inc_vat: int}|null, promo: bool, badge: string|null} */
    public static function priceBlock(ProductPrice $price): array
    {
        $promo = $price->status === DiscountStatus::Active && $price->savings > 0;

        return [
            'selling' => Money::json($price->selling),
            'regular' => $promo ? Money::json($price->regular) : null,
            'promo' => $promo,
            'badge' => $promo ? $price->badge : null,
        ];
    }

    /** @return array{alt: string, thumb: string, card: string, full: string, width: int|null, height: int|null}|null */
    public static function imageBlock(?ProductImage $image): ?array
    {
        if ($image === null) {
            return null;
        }

        return [
            'alt' => (string) $image->alt,
            'thumb' => $image->url('thumb'),
            'card' => $image->url('card'),
            'full' => $image->url('full'),
            'width' => $image->width,
            'height' => $image->height,
        ];
    }
}
