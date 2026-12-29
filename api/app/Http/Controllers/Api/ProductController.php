<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductListingRequest;
use App\Http\Resources\ProductCardResource;
use App\Services\Catalog\CardLoader;
use App\Services\Catalog\FacetBuilder;
use App\Services\Catalog\ProductQuery;
use Illuminate\Http\JsonResponse;

class ProductController extends Controller
{
    public function index(ProductListingRequest $request, ProductQuery $products, CardLoader $cards, FacetBuilder $facets): JsonResponse
    {
        $c = $products->resolveSearch($request->criteria($products));

        $pool = $products->pool($c);
        $poolTotal = (clone $pool)->count();

        $filtered = $products->applyFilters(clone $pool, $c);
        $total = $c->hasFilters() ? (clone $filtered)->count() : $poolTotal;

        $ids = $products->sort($filtered, $c)
            ->forPage($c->page, $c->perPage)
            ->pluck('products.id');

        $data = $cards->load($ids, $c->today)
            ->map(fn ($p) => (new ProductCardResource($p))->resolve())
            ->all();

        return response()->json([
            'data' => $data,
            'facets' => $facets->build($pool, $c),
            'meta' => [
                'pool' => $c->pool,
                'category' => $c->category ? ['name' => $c->category->name, 'slug' => $c->category->slug] : null,
                'query' => $c->query,
                'fuzzy' => $c->fuzzy,
                'total' => $total,
                'pool_total' => $poolTotal,
                'page' => $c->page,
                'per_page' => $c->perPage,
                'last_page' => max(1, (int) ceil($total / $c->perPage)),
                'sort' => $c->sort,
            ],
        ]);
    }
}
