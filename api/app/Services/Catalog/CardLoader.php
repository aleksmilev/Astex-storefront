<?php

namespace App\Services\Catalog;

use App\Models\Product;
use App\Support\SofiaDate;
use Illuminate\Support\Collection;

/**
 * Loads everything the product Card needs for a set of ids in a constant number of queries, keeps the
 * order of the given ids, and attaches the pricing for the Sofia date. Ids that no longer exist are skipped.
 */
class CardLoader
{
    /**
     * @param  iterable<int>  $ids
     * @return Collection<int, Product>
     */
    public function load(iterable $ids, ?string $today = null): Collection
    {
        $ids = collect($ids)->map(fn ($id) => (int) $id)->values();

        if ($ids->isEmpty()) {
            return collect();
        }

        $today ??= SofiaDate::today();

        $products = Product::query()
            ->whereIn('products.id', $ids)
            ->with(['brand', 'category', 'images'])
            ->withExists('optionGroups as has_options')
            ->get()
            ->keyBy('id');

        return $ids
            ->filter(fn (int $id) => $products->has($id))
            ->map(function (int $id) use ($products, $today) {
                $product = $products[$id];
                $product->setAttribute('card_price', $product->price($today));

                return $product;
            })
            ->values();
    }
}
