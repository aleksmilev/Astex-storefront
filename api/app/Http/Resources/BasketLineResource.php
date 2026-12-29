<?php

namespace App\Http\Resources;

use App\Services\Baskets\PricedLine;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One basket line. A product that is no longer visible shows only its name and SKU (`slug: null` means "no link").
 */
class BasketLineResource extends JsonResource
{
    public static $wrap = null;

    public function __construct(PricedLine $resource)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var PricedLine $l */
        $l = $this->resource;
        $pricing = $l->pricing;

        return [
            'id' => $l->item->id,
            'type' => $l->item->item_type,
            'product' => $l->product ? $this->product($l) : null,
            'pack' => $l->pack ? ['id' => $l->pack->id, 'title' => $l->pack->title, 'seats' => $l->pack->seats] : null,
            'qty' => $l->qty,
            'choice_ids' => $l->choiceIds,
            'options' => $l->options,
            'config' => $l->config,
            'options_changed' => $l->optionsChanged,
            'available' => $l->available,
            'unavailable_reason' => $l->unavailableReason,
            'pricing' => $pricing === null ? null : [
                'unit_base' => Money::json($pricing->unitBase),
                'tier_factor_bp' => 10000 - $pricing->tierBp,
                'unit' => Money::json($pricing->unit),
                'line' => Money::json($pricing->line),
            ],
        ];
    }

    /** @return array<string, mixed> */
    private function product(PricedLine $l): array
    {
        $p = $l->product;

        if (! $l->productVisible) {
            return [
                'id' => $p->id, 'sku' => $p->sku, 'slug' => null, 'name' => $p->name, 'brand' => null,
                'short_spec' => null, 'in_stock' => false, 'image' => null,
            ];
        }

        $image = $p->mainImage();

        return [
            'id' => $p->id,
            'sku' => $p->sku,
            'slug' => $p->slug,
            'name' => $p->name,
            'brand' => $p->brand?->name,
            'short_spec' => $p->shortSpec(),
            'in_stock' => (bool) $p->in_stock,
            'image' => $image ? ['thumb' => $image->url('thumb'), 'alt' => (string) $image->alt] : null,
        ];
    }
}
