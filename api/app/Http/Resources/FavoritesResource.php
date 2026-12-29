<?php

namespace App\Http\Resources;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;

/** `{items: [Card], count}` for the visible favorites. The resource wraps the loaded products. */
class FavoritesResource extends JsonResource
{
    public static $wrap = null;

    /** @param  Collection<int, Product>  $resource */
    public function __construct(Collection $resource)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'items' => $this->resource->map(fn ($p) => (new ProductCardResource($p))->resolve($request))->values()->all(),
            'count' => $this->resource->count(),
        ];
    }
}
