<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ProductListingRequest;
use App\Http\Resources\ProductCardResource;
use App\Http\Resources\ProductDetailResource;
use App\Models\Product;
use App\Models\SlugRedirect;
use App\Services\Catalog\CardLoader;
use App\Services\Catalog\FacetBuilder;
use App\Services\Catalog\ProductQuery;
use App\Services\Catalog\RelatedProducts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

    /** "Разгледайте още": the first 4 visible in-stock products by id, minus the ids in `exclude[]`. */
    public function recommended(Request $request, CardLoader $cards): JsonResponse
    {
        $exclude = collect((array) $request->query('exclude', []))
            ->take(100)
            ->filter(fn ($id) => is_string($id) && ctype_digit($id))
            ->map(fn ($id) => (int) $id)
            ->all();

        $ids = Product::query()->visible()->inStock()
            ->when($exclude !== [], fn ($q) => $q->whereNotIn('products.id', $exclude))
            ->orderBy('products.id')
            ->limit(4)
            ->pluck('products.id');

        return response()->json([
            'data' => $cards->load($ids)->map(fn ($p) => (new ProductCardResource($p))->resolve())->all(),
        ]);
    }

    public function show(string $slug, CardLoader $cards, RelatedProducts $related): JsonResponse
    {
        $id = Product::query()->visible()->where('products.slug', $slug)->value('products.id');

        if ($id === null) {
            return $this->notFound($slug);
        }

        $product = $cards->load([$id])->first();
        $product->loadMissing('optionGroups.choices', 'category.attributeDefinitions');

        return response()->json((new ProductDetailResource($product, $related->for($product)))->resolve());
    }

    /** An old slug of a visible product answers 404 with a redirect hint; anything else is a plain 404. */
    private function notFound(string $slug): JsonResponse
    {
        $body = ['message' => 'Продуктът не е наличен.'];

        $redirect = SlugRedirect::query()->where('entity_type', 'product')->where('old_slug', $slug)->first();
        $target = $redirect ? Product::query()->visible()->where('products.id', $redirect->entity_id)->value('products.slug') : null;

        if ($target !== null) {
            $body['redirect'] = ['slug' => $target];
        }

        return response()->json($body, 404);
    }
}
