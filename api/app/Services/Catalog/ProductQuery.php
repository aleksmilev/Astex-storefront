<?php

namespace App\Services\Catalog;

use App\Enums\AttributeType;
use App\Models\Brand;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Builds the product listing queries: pool, filter groups (OR inside a group, AND across groups), sorting.
 * Facet counts (FacetBuilder) reuse applyFilters() with a skipped group.
 */
class ProductQuery
{
    /** Price buckets on the ex-VAT selling price, in cents: [min inclusive, max exclusive]. */
    public const PRICE_BUCKETS = [
        'lt100' => [null, 10000],
        '100-499' => [10000, 50000],
        '500-999' => [50000, 100000],
        'gte1000' => [100000, null],
    ];

    /** @return Collection<string, CategoryAttribute> filterable attributes by key, in position order */
    public function filterableAttributes(Category $category): Collection
    {
        return $category->attributeDefinitions()->where('is_filterable', true)->get()->keyBy('key');
    }

    public function __construct(private readonly SearchService $search) {}

    /** @return list<string> */
    public function tokens(string $query): array
    {
        return $this->search->tokens($query);
    }

    /**
     * For a search pool: when the strict search finds nothing but the typo-tolerant one does, switch to that mode.
     */
    public function resolveSearch(ListingCriteria $c): ListingCriteria
    {
        if (! $c->isRankedSearch()) {
            return $c;
        }

        $strict = Product::query()->visible();
        $this->search->applyStrict($strict, $c->tokens);

        if ($strict->exists()) {
            return $c;
        }

        $fuzzy = Product::query()->visible();
        $this->search->applyFuzzy($fuzzy, $c->tokens);

        return $fuzzy->exists() ? $c->withFuzzy(true) : $c;
    }

    /** @return Builder<Product> The visible products of the chosen pool, before filters. */
    public function pool(ListingCriteria $c): Builder
    {
        $q = Product::query()->visible();

        switch ($c->pool) {
            case ListingCriteria::POOL_PROMO:
                $q->promoActive($c->today)->whereRaw(SellingPriceSql::expression().' < products.price_cents', SellingPriceSql::bindings($c->today));
                break;
            case ListingCriteria::POOL_CATEGORY:
                $q->where('products.category_id', $c->category->id);
                break;
            case ListingCriteria::POOL_SEARCH:
                // An empty query is all products.
                $c->fuzzy ? $this->search->applyFuzzy($q, $c->tokens) : $this->search->applyStrict($q, $c->tokens);
                break;
        }

        return $q;
    }

    /**
     * @param  Builder<Product>  $q
     * @return Builder<Product>
     */
    public function applyFilters(Builder $q, ListingCriteria $c, ?string $skipGroup = null): Builder
    {
        foreach ($c->filters as $group => $values) {
            if ($group === $skipGroup) {
                continue;
            }

            $q->where(fn (Builder $w) => $this->applyGroup($w, $group, $values, $c));
        }

        return $q;
    }

    /**
     * @param  Builder<Product>  $w
     * @param  list<string>  $values
     */
    private function applyGroup(Builder $w, string $group, array $values, ListingCriteria $c): void
    {
        if ($group === 'availability') {
            $w->whereIn('products.in_stock', array_map(fn ($v) => $v === 'in_stock', $values));
        } elseif ($group === 'price') {
            foreach ($values as $bucket) {
                [$min, $max] = self::PRICE_BUCKETS[$bucket];
                $w->orWhere(function (Builder $b) use ($min, $max, $c) {
                    $expr = SellingPriceSql::expression();
                    $bind = SellingPriceSql::bindings($c->today);
                    $min !== null && $b->whereRaw("$expr >= ?", [...$bind, $min]);
                    $max !== null && $b->whereRaw("$expr < ?", [...$bind, $max]);
                });
            }
        } elseif ($group === 'brand') {
            $w->whereIn('products.brand_id', Brand::query()->whereIn('slug', $values)->select('id'));
        } elseif (str_starts_with($group, 'attr.')) {
            $this->applyAttribute($w, $c->attributes->get(substr($group, 5)), $values);
        }
    }

    /**
     * @param  Builder<Product>  $w
     * @param  list<string>  $values
     */
    private function applyAttribute(Builder $w, ?CategoryAttribute $attribute, array $values): void
    {
        if ($attribute === null) {
            return;
        }

        $text = self::attributeValueSql();

        if ($attribute->type === AttributeType::Number) {
            $numbers = array_values(array_filter($values, 'is_numeric'));
            $numbers === [] ? $w->whereRaw('false') : $w->whereRaw(
                "($text)::numeric in (".implode(',', array_fill(0, count($numbers), '?::numeric')).')',
                [$attribute->key, $attribute->key, $attribute->key, ...$numbers],
            );

            return;
        }

        $w->whereRaw("$text in (".implode(',', array_fill(0, count($values), '?')).')', [$attribute->key, $attribute->key, $attribute->key, ...$values]);
    }

    /**
     * SQL for the filter value of an attribute (3 `?` bindings, all the key): the `value` of a
     * `{value, display}` object or the scalar itself, as text.
     */
    public static function attributeValueSql(): string
    {
        return "CASE WHEN jsonb_typeof(products.attribute_values -> ?::text) = 'object'
            THEN products.attribute_values -> ?::text ->> 'value'
            ELSE products.attribute_values ->> ?::text END";
    }

    /**
     * @param  Builder<Product>  $q
     * @return Builder<Product>
     */
    public function sort(Builder $q, ListingCriteria $c): Builder
    {
        if ($c->sort === 'price_asc' || $c->sort === 'price_desc') {
            $q->orderBySellingPrice($c->sort === 'price_desc' ? 'desc' : 'asc', $c->today);
        } elseif ($c->isRankedSearch()) {
            $this->search->applyRanking($q, (string) $c->query, $c->tokens);
        }

        return $q->orderBy('products.id');
    }
}
