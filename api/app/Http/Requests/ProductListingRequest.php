<?php

namespace App\Http\Requests;

use App\Models\Category;
use App\Services\Catalog\ListingCriteria;
use App\Services\Catalog\ProductQuery;
use App\Support\SofiaDate;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

/**
 * Parameters of GET /api/products. Wrong types are 422; unknown filter values are dropped silently
 * and out-of-range numbers are clamped, so old links never break.
 */
class ProductListingRequest extends FormRequest
{
    public const AVAILABILITY = ['in_stock', 'on_request'];

    public const PRICE = ['lt100', '100-499', '500-999', 'gte1000'];

    public const SORTS = ['rec', 'price_asc', 'price_desc'];

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'category' => ['nullable', 'string'],
            'q' => ['nullable', 'string'],
            'promo' => ['nullable'],
            'availability' => ['nullable', 'array'],
            'price' => ['nullable', 'array'],
            'brand' => ['nullable', 'array'],
            'attr' => ['nullable', 'array'],
            'sort' => ['nullable', 'string'],
            'page' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer'],
        ];
    }

    public function criteria(ProductQuery $products): ListingCriteria
    {
        $query = $this->has('q') ? mb_substr(trim((string) $this->input('q', '')), 0, 100) : null;
        $category = null;
        $attributes = collect();

        if ($query !== null) {
            $pool = ListingCriteria::POOL_SEARCH;
        } elseif ((string) $this->input('promo') === '1') {
            $pool = ListingCriteria::POOL_PROMO;
        } elseif ($this->filled('category')) {
            $pool = ListingCriteria::POOL_CATEGORY;
            $category = $this->resolveCategory((string) $this->input('category'));
            $attributes = $products->filterableAttributes($category);
        } else {
            $pool = ListingCriteria::POOL_ALL;
        }

        $filters = array_filter([
            'availability' => $this->known('availability', self::AVAILABILITY),
            'price' => $this->known('price', self::PRICE),
            'brand' => $this->strings($this->input('brand')),
        ]);

        foreach ((array) $this->input('attr', []) as $key => $values) {
            if (is_string($key) && $attributes->has($key) && ($clean = $this->strings($values))) {
                $filters["attr.$key"] = $clean;
            }
        }

        $sort = (string) $this->input('sort', 'rec');

        return new ListingCriteria(
            pool: $pool,
            category: $category,
            query: $query,
            tokens: $query === null ? [] : $products->tokens($query),
            filters: $filters,
            attributes: $attributes,
            sort: in_array($sort, self::SORTS, true) ? $sort : 'rec',
            page: max(1, (int) $this->input('page', 1)),
            perPage: min(48, max(1, (int) $this->input('per_page', 24))),
            today: SofiaDate::today(),
        );
    }

    private function resolveCategory(string $slug): Category
    {
        $category = Category::query()->active()->listing()->where('slug', $slug)->first();

        if ($category === null) {
            throw new HttpResponseException(response()->json(['message' => 'Категорията не е намерена.'], 404));
        }

        return $category;
    }

    /**
     * @param  list<string>  $allowed
     * @return list<string>
     */
    private function known(string $key, array $allowed): array
    {
        return array_values(array_intersect($allowed, $this->strings($this->input($key))));
    }

    /** @return list<string> */
    private function strings(mixed $value): array
    {
        $values = is_array($value) ? $value : (is_string($value) ? [$value] : []);

        return array_values(array_unique(array_filter($values, fn ($v) => is_string($v) && $v !== '')));
    }
}
