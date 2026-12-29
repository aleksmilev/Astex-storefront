<?php

namespace App\Http\Resources;

use App\Services\Baskets\PricedBasket;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A priced cart or quote list. Totals keep the {ex_vat}/{inc_vat} object form so money() takes one input everywhere. */
class BasketResource extends JsonResource
{
    public static $wrap = null;

    public function __construct(PricedBasket $resource)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var PricedBasket $b */
        $b = $this->resource;

        return [
            'kind' => $b->kind->value,
            'items' => array_map(fn ($line) => (new BasketLineResource($line))->resolve($request), $b->lines),
            'totals' => [
                'count' => $b->count,
                'subtotal' => ['ex_vat' => $b->subtotal],
                'vat' => ['ex_vat' => $b->vat],
                'total' => ['inc_vat' => $b->total],
            ],
        ];
    }
}
