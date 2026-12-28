<?php

namespace App\Models;

use App\Enums\CategoryKind;
use App\Models\Concerns\CleansUpImages;
use App\Models\Concerns\HasCatalogSlug;
use App\Services\Catalog\Slugger;
use App\Services\Media\ImageStorage;
use Database\Factories\CategoryFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'category_group_id', 'name', 'slug', 'kind', 'page_path', 'description', 'icon',
    'image_path', 'image_alt', 'image_variants', 'position', 'is_archived', 'meta_title', 'meta_description',
])]
class Category extends Model
{
    /** @use HasFactory<CategoryFactory> */
    use CleansUpImages;

    use HasCatalogSlug;
    use HasFactory;

    public static function imageColumns(): array
    {
        return ['image_path' => 'image_variants'];
    }

    /** URL of a WebP variant, falling back to the original until variants exist. */
    public function imageUrl(string $variant = 'card'): ?string
    {
        return app(ImageStorage::class)->url($this->image_variants[$variant] ?? $this->image_path);
    }

    public function slugBase(): string
    {
        return app(Slugger::class)->slugify($this->name);
    }

    protected function casts(): array
    {
        return [
            'kind' => CategoryKind::class,
            'image_variants' => 'array',
            'is_archived' => 'boolean',
        ];
    }

    /** @return BelongsTo<CategoryGroup, $this> */
    public function group(): BelongsTo
    {
        return $this->belongsTo(CategoryGroup::class, 'category_group_id');
    }

    /** @return HasMany<Product, $this> */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    /**
     * Attribute definitions of this category. Not named `attributes`: Eloquent reserves that property.
     *
     * @return HasMany<CategoryAttribute, $this>
     */
    public function attributeDefinitions(): HasMany
    {
        return $this->hasMany(CategoryAttribute::class)->orderBy('position')->orderBy('id');
    }

    /**
     * "Подходящи допълнения": ordered complement categories.
     *
     * @return BelongsToMany<Category, $this>
     */
    public function complements(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'category_complements', 'category_id', 'complement_category_id')
            ->withPivot('position')
            ->orderByPivot('position');
    }

    /** @param  Builder<Category>  $query */
    public function scopeActive(Builder $query): void
    {
        $query->where('categories.is_archived', false);
    }

    /** @param  Builder<Category>  $query */
    public function scopeListing(Builder $query): void
    {
        $query->where('categories.kind', CategoryKind::Listing->value);
    }

    /** Menu order: group position, then category position. */
    public function scopeOrdered(Builder $query): void
    {
        $query->join('category_groups', 'category_groups.id', '=', 'categories.category_group_id')
            ->select('categories.*')
            ->orderBy('category_groups.position')
            ->orderBy('category_groups.id')
            ->orderBy('categories.position')
            ->orderBy('categories.id');
    }

    /** Storefront link: the page path for page categories, otherwise the listing URL. */
    public function link(): string
    {
        if ($this->kind === CategoryKind::Page && $this->page_path) {
            return $this->page_path;
        }

        return '/katalog/'.$this->slug;
    }
}
