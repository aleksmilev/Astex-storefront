<?php

namespace App\Services\Catalog;

use App\Models\Category;
use App\Models\CategoryAttribute;
use Illuminate\Support\Collection;

/**
 * A normalized listing request. `filters` maps a group key (`availability`, `price`, `brand`, `attr.<key>`)
 * to its selected values; only known values are kept. `attributes` holds the filterable attribute
 * definitions of the category (empty unless the pool is a single category).
 */
final readonly class ListingCriteria
{
    public const POOL_SEARCH = 'search';

    public const POOL_PROMO = 'promo';

    public const POOL_CATEGORY = 'category';

    public const POOL_ALL = 'all';

    /**
     * @param  list<string>  $tokens
     * @param  array<string, list<string>>  $filters
     * @param  Collection<string, CategoryAttribute>  $attributes  keyed by attribute key
     */
    public function __construct(
        public string $pool,
        public ?Category $category,
        public ?string $query,
        public array $tokens,
        public array $filters,
        public Collection $attributes,
        public string $sort,
        public int $page,
        public int $perPage,
        public string $today,
        public bool $fuzzy = false,
    ) {}

    public function withFuzzy(bool $fuzzy): self
    {
        return new self(
            $this->pool, $this->category, $this->query, $this->tokens, $this->filters, $this->attributes,
            $this->sort, $this->page, $this->perPage, $this->today, $fuzzy,
        );
    }

    public function isRankedSearch(): bool
    {
        return $this->pool === self::POOL_SEARCH && $this->tokens !== [];
    }

    public function hasFilters(): bool
    {
        return $this->filters !== [];
    }
}
