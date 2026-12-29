<?php

namespace App\Services\Catalog;

use App\Models\Product;
use Illuminate\Support\Collection;

/**
 * "Подходящи допълнения": the first in-stock product of each complement category (in complement order),
 * then filled up to four with the remaining candidates by id (demo/prototype.js lines 59-61).
 */
class RelatedProducts
{
    public const LIMIT = 4;

    public function __construct(private readonly CardLoader $cards) {}

    /** @return Collection<int, Product> cards-ready products */
    public function for(Product $product, ?string $today = null): Collection
    {
        $complementIds = $product->category->complements()->pluck('categories.id')->map(fn ($id) => (int) $id)->all();

        if ($complementIds === []) {
            return collect();
        }

        $candidates = Product::query()->visible()->inStock()
            ->where('products.id', '!=', $product->id)
            ->whereIn('products.category_id', $complementIds)
            ->orderBy('products.id')
            ->get(['products.id', 'products.category_id']);

        $picked = [];
        foreach ($complementIds as $categoryId) {
            if ($first = $candidates->first(fn ($c) => $c->category_id === $categoryId)) {
                $picked[$first->id] = true;
            }
        }

        foreach ($candidates as $candidate) {
            if (count($picked) >= self::LIMIT) {
                break;
            }
            $picked[$candidate->id] ??= true;
        }

        return $this->cards->load(array_slice(array_keys($picked), 0, self::LIMIT), $today);
    }
}
