<?php

namespace App\Http\Resources;

use App\Enums\DiscountStatus;
use App\Models\Product;
use App\Models\ProductOptionChoice;
use App\Models\ProductOptionGroup;
use App\Services\Catalog\SpecTableBuilder;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/** The Card plus everything the product page needs. Expects `optionGroups.choices`, `category.attributeDefinitions` and `images` loaded. */
class ProductDetailResource extends ProductCardResource
{
    /** @param  Collection<int, Product>  $related */
    public function __construct(Product $resource, private readonly Collection $related)
    {
        parent::__construct($resource);
    }

    private function promoActive(): bool
    {
        $price = $this->resource->price();

        return $price->status === DiscountStatus::Active && $price->savings > 0;
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var Product $p */
        $p = $this->resource;

        return [
            ...parent::toArray($request),
            'description' => (string) $p->description,
            // Last day of an active promotion (Sofia calendar date), for the structured data's priceValidUntil.
            'promo_ends_on' => $this->promoActive() ? $p->discount_ends_on?->format('Y-m-d') : null,
            'warranty' => $p->warranty,
            'spec_lines' => array_values($p->spec_lines ?? []),
            'images' => $p->images->map(fn ($image) => self::imageBlock($image))->all(),
            'option_groups' => $p->optionGroups->map(fn (ProductOptionGroup $g) => [
                'id' => $g->id,
                'label' => $g->label,
                'choices' => $g->choices->map(fn (ProductOptionChoice $c) => [
                    'id' => $c->id,
                    'label' => $c->label,
                    'extra' => Money::json((int) $c->extra_cents),
                ])->all(),
            ])->all(),
            'spec_table' => app(SpecTableBuilder::class)->build($p),
            'delivery' => [
                'in_stock' => $p->in_stock,
                'text' => $p->in_stock
                    ? 'Срок за доставка на налични артикули: 1–3 работни дни.'
                    : 'Срокът за доставка се уточнява при запитване.',
            ],
            'related' => $this->related->map(fn (Product $r) => (new ProductCardResource($r))->resolve())->all(),
        ];
    }
}
