<?php

namespace App\Models;

use App\Casts\JsonObject;
use App\Enums\CategoryKind;
use App\Enums\DiscountDisplay;
use App\Enums\DiscountKind;
use App\Models\Concerns\HasCatalogSlug;
use App\Models\Concerns\HasMicrosecondTimestamps;
use App\Services\Catalog\Slugger;
use App\Services\Pricing\Discount;
use App\Services\Pricing\PriceCalculator;
use App\Services\Pricing\ProductPrice;
use App\Support\SofiaDate;
use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use LogicException;

/**
 * Price columns are integer EUR cents excluding VAT. The column is `attribute_values`, not `attributes`,
 * because Eloquent reserves `$attributes`.
 */
#[Fillable([
    'sku', 'slug', 'name', 'brand_id', 'category_id', 'description', 'warranty', 'in_stock', 'price_cents',
    'discount_kind', 'discount_value', 'discount_display', 'discount_starts_on', 'discount_ends_on',
    'legacy_promo', 'spec_lines', 'attribute_values', 'is_archived',
])]
class Product extends Model
{
    use HasCatalogSlug;

    /** @use HasFactory<ProductFactory> */
    use HasFactory;

    use HasMicrosecondTimestamps;

    public function slugBase(): string
    {
        return app(Slugger::class)->productSlug($this->name, $this->sku);
    }

    protected static function booted(): void
    {
        // The SKU is a stable business identifier: it never changes after creation.
        static::updating(function (Product $product) {
            if ($product->isDirty('sku')) {
                throw new LogicException('SKU is immutable');
            }
        });
    }

    protected function casts(): array
    {
        return [
            'in_stock' => 'boolean',
            'is_archived' => 'boolean',
            'legacy_promo' => 'boolean',
            'price_cents' => 'integer',
            'discount_value' => 'integer',
            'discount_kind' => DiscountKind::class,
            'discount_display' => DiscountDisplay::class,
            'discount_starts_on' => 'immutable_date:Y-m-d',
            'discount_ends_on' => 'immutable_date:Y-m-d',
            'spec_lines' => 'array',
            'attribute_values' => JsonObject::class,
        ];
    }

    /** @return BelongsTo<Brand, $this> */
    public function brand(): BelongsTo
    {
        return $this->belongsTo(Brand::class);
    }

    /** @return BelongsTo<Category, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /** @return HasMany<ProductImage, $this> */
    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('position')->orderBy('id');
    }

    /** @return HasMany<ProductOptionGroup, $this> */
    public function optionGroups(): HasMany
    {
        return $this->hasMany(ProductOptionGroup::class)->orderBy('position')->orderBy('id');
    }

    /** Shown on the storefront: not archived, and in a category that is active and holds products. */
    public function scopeVisible(Builder $query): void
    {
        $query->where('products.is_archived', false)
            ->whereHas('category', fn (Builder $c) => $c
                ->where('is_archived', false)
                ->where('kind', CategoryKind::Listing->value));
    }

    public function scopeInStock(Builder $query): void
    {
        $query->where('products.in_stock', true);
    }

    /** SQL twin of DiscountStatus::Active, in Sofia business time, both ends inclusive. */
    public function scopePromoActive(Builder $query, ?string $today = null): void
    {
        $today ??= SofiaDate::today();

        $query->whereNotNull('products.discount_kind')
            ->where('products.discount_value', '>', 0)
            ->where(fn (Builder $q) => $q->whereNull('products.discount_starts_on')->orWhere('products.discount_starts_on', '<=', $today))
            ->where(fn (Builder $q) => $q->whereNull('products.discount_ends_on')->orWhere('products.discount_ends_on', '>=', $today));
    }

    /**
     * Adds `promo_status` (none|scheduled|active|expired), the SQL twin of PriceCalculator::status() on the Sofia date.
     *
     * @param  Builder<Product>  $query
     */
    public function scopeWithPromoStatus(Builder $query, ?string $today = null): void
    {
        $query->select('products.*')->selectRaw(self::PROMO_STATUS_SQL.' as promo_status', [$today ??= SofiaDate::today(), $today]);
    }

    /** Orders by promotion state (active, scheduled, expired, none), then name. Pass the same date as withPromoStatus. */
    public function scopeOrderByPromoStatus(Builder $query, ?string $today = null): void
    {
        $today ??= SofiaDate::today();

        $query->orderByRaw(
            'CASE '.self::PROMO_STATUS_SQL." WHEN 'active' THEN 1 WHEN 'scheduled' THEN 2 WHEN 'expired' THEN 3 ELSE 4 END",
            [$today, $today],
        )->orderBy('products.name')->orderBy('products.id');
    }

    /** Filters by promotion state; `$status` is one of none|scheduled|active|expired. */
    public function scopeWherePromoStatus(Builder $query, string $status, ?string $today = null): void
    {
        $today ??= SofiaDate::today();

        $query->whereRaw('('.self::PROMO_STATUS_SQL.') = ?', [$today, $today, $status]);
    }

    private const PROMO_STATUS_SQL = "CASE
        WHEN products.discount_kind IS NULL OR products.discount_value <= 0 THEN 'none'
        WHEN products.discount_starts_on IS NOT NULL AND products.discount_starts_on > ?::date THEN 'scheduled'
        WHEN products.discount_ends_on IS NOT NULL AND products.discount_ends_on < ?::date THEN 'expired'
        ELSE 'active' END";

    public function discount(): Discount
    {
        return new Discount(
            $this->discount_kind,
            (int) $this->discount_value,
            $this->discount_display ?? DiscountDisplay::Percent,
            $this->discount_starts_on?->format('Y-m-d'),
            $this->discount_ends_on?->format('Y-m-d'),
        );
    }

    public function price(?string $today = null): ProductPrice
    {
        return app(PriceCalculator::class)->productPrice((int) $this->price_cents, $this->discount(), $today);
    }

    public function mainImage(): ?ProductImage
    {
        return $this->relationLoaded('images') ? $this->images->first() : $this->images()->first();
    }

    /** Spec lines joined for cards. */
    public function shortSpec(): string
    {
        return implode(' · ', $this->spec_lines ?? []);
    }

    /**
     * SQL twin of `price()->selling` for sorting: the price minus the savings of a promotion that is active
     * on `$today` (Sofia date), with the same rounding as PriceCalculator.
     *
     * @param  Builder<Product>  $query
     */
    public function scopeOrderBySellingPrice(Builder $query, string $direction = 'asc', ?string $today = null): void
    {
        $today ??= SofiaDate::today();
        $direction = strtolower($direction) === 'desc' ? 'desc' : 'asc';

        $query->orderByRaw(
            "products.price_cents - CASE
                WHEN products.discount_kind IS NOT NULL AND products.discount_value > 0
                     AND (products.discount_starts_on IS NULL OR products.discount_starts_on <= ?)
                     AND (products.discount_ends_on IS NULL OR products.discount_ends_on >= ?)
                THEN CASE WHEN products.discount_kind = 'amount'
                          THEN LEAST(products.price_cents, products.discount_value)
                          ELSE ROUND(products.price_cents::numeric * LEAST(10000, products.discount_value) / 10000) END
                ELSE 0 END {$direction}",
            [$today, $today],
        );
    }

    /** True when some option choice has a surcharge. Uses the loaded `optionGroups.choices` when present. */
    public function hasPricedOptions(): bool
    {
        if ($this->relationLoaded('optionGroups') && $this->optionGroups->every(fn ($g) => $g->relationLoaded('choices'))) {
            return $this->optionGroups->contains(fn ($g) => $g->choices->contains(fn ($c) => $c->extra_cents > 0));
        }

        return $this->optionGroups()
            ->whereHas('choices', fn (Builder $c) => $c->where('extra_cents', '>', 0))
            ->exists();
    }
}
