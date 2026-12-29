<?php

namespace App\Services\Catalog;

use App\Enums\AttributeType;
use App\Models\CategoryAttribute;
use App\Models\Product;
use App\Support\AttributeFormatter;
use Illuminate\Database\Eloquent\Builder;

/**
 * Filter groups with disjunctive counts (demo `render()`): a value's count is the number of pool products
 * that pass every active group except its own and match the value. The value set of a group comes from the
 * unfiltered pool, so a value that other filters reduce to 0 stays listed with `count: 0`.
 */
class FacetBuilder
{
    private const MAX_ATTRIBUTE_GROUPS = 8;

    public function __construct(private readonly ProductQuery $products) {}

    /**
     * @param  Builder<Product>  $pool  the pool without filters
     * @return list<array{key: string, label: string, values: list<array{value: string, label: string, count: int, active: bool}>}>
     */
    public function build(Builder $pool, ListingCriteria $c): array
    {
        $groups = [
            ['availability', 'Наличност', null],
            ['price', 'Цена без ДДС', null],
            ['brand', 'Марка', null],
        ];

        foreach ($c->attributes->take(self::MAX_ATTRIBUTE_GROUPS) as $attribute) {
            $groups[] = ["attr.{$attribute->key}", $attribute->label, $attribute];
        }

        $facets = [];

        foreach ($groups as [$key, $label, $attribute]) {
            $valueSet = $this->aggregate(clone $pool, $key, $attribute, $c);

            if ($valueSet === []) {
                continue;
            }

            $others = array_diff_key($c->filters, [$key => true]);
            $counts = $others === []
                ? array_map(fn (array $v) => $v['count'], $valueSet)
                : array_map(fn (array $v) => $v['count'], $this->aggregate(
                    $this->products->applyFilters(clone $pool, $c, $key), $key, $attribute, $c,
                ));

            $active = $c->filters[$key] ?? [];
            $values = [];
            foreach ($valueSet as $value => $info) {
                $values[] = [
                    'value' => (string) $value,
                    'label' => $info['label'],
                    'count' => (int) ($counts[$value] ?? 0),
                    'active' => in_array((string) $value, $active, true),
                ];
            }

            $facets[] = ['key' => $key, 'label' => $label, 'values' => $values];
        }

        return $facets;
    }

    /**
     * Counts per value of one group over the given query, in display order.
     *
     * @param  Builder<Product>  $q
     * @return array<string, array{label: string, count: int}>
     */
    private function aggregate(Builder $q, string $key, ?CategoryAttribute $attribute, ListingCriteria $c): array
    {
        $q = $q->reorder();

        return match (true) {
            $key === 'availability' => $this->availability($q),
            $key === 'price' => $this->price($q, $c),
            $key === 'brand' => $this->brand($q),
            default => $this->attribute($q, $attribute),
        };
    }

    /** @return array<string, array{label: string, count: int}> */
    private function availability(Builder $q): array
    {
        $rows = $q->selectRaw('products.in_stock as v, count(*) as c')->groupBy('products.in_stock')->toBase()->get();
        $counts = $rows->mapWithKeys(fn ($r) => [$r->v ? 'in_stock' : 'on_request' => (int) $r->c]);

        return $this->ordered(['in_stock' => 'В наличност', 'on_request' => 'По заявка'], $counts->all());
    }

    /** @return array<string, array{label: string, count: int}> */
    private function price(Builder $q, ListingCriteria $c): array
    {
        $sell = SellingPriceSql::expression();
        $bind = SellingPriceSql::bindings($c->today);

        $case = "CASE WHEN $sell < 10000 THEN 'lt100' WHEN $sell < 50000 THEN '100-499' WHEN $sell < 100000 THEN '500-999' ELSE 'gte1000' END";
        $rows = $q->selectRaw("$case as v, count(*) as c", [...$bind, ...$bind, ...$bind])->groupBy('v')->toBase()->get();

        return $this->ordered([
            'lt100' => 'до 100 €', '100-499' => '100–499 €', '500-999' => '500–999 €', 'gte1000' => 'от 1000 €',
        ], $rows->mapWithKeys(fn ($r) => [$r->v => (int) $r->c])->all());
    }

    /** @return array<string, array{label: string, count: int}> */
    private function brand(Builder $q): array
    {
        $rows = $q->join('brands', 'brands.id', '=', 'products.brand_id')
            ->selectRaw('brands.slug as v, brands.name as n, count(*) as c')
            ->groupBy('brands.id', 'brands.slug', 'brands.name')
            ->orderBy('brands.name')
            ->toBase()->get();

        return $rows->mapWithKeys(fn ($r) => [$r->v => ['label' => $r->n, 'count' => (int) $r->c]])->all();
    }

    /** @return array<string, array{label: string, count: int}> */
    private function attribute(Builder $q, CategoryAttribute $attribute): array
    {
        $key = $attribute->key;
        $rows = $q->whereRaw('jsonb_exists(products.attribute_values, ?)', [$key])
            ->selectRaw(ProductQuery::attributeValueSql().' as v, count(*) as c', [$key, $key, $key])
            ->groupBy('v')
            ->toBase()->get()
            ->filter(fn ($r) => $r->v !== null && $r->v !== '');

        $rows = $attribute->type === AttributeType::Number
            ? $rows->sortBy(fn ($r) => (float) $r->v)
            : $rows->sort(fn ($a, $b) => strcoll($a->v, $b->v));

        return $rows->mapWithKeys(fn ($r) => [(string) $r->v => [
            'label' => AttributeFormatter::label($attribute, (string) $r->v),
            'count' => (int) $r->c,
        ]])->all();
    }

    /**
     * @param  array<string, string>  $order  value => label, in display order
     * @param  array<string, int>  $counts
     * @return array<string, array{label: string, count: int}>
     */
    private function ordered(array $order, array $counts): array
    {
        $out = [];
        foreach ($order as $value => $label) {
            if (($counts[$value] ?? 0) > 0) {
                $out[$value] = ['label' => $label, 'count' => $counts[$value]];
            }
        }

        return $out;
    }
}
