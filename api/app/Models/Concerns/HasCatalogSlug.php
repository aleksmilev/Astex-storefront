<?php

namespace App\Models\Concerns;

use App\Services\Catalog\Slugger;
use App\Services\Catalog\SlugRedirector;

/**
 * Slug upkeep for products and categories. An explicitly set slug (the seeders) is kept. A new model
 * without one gets a unique slug; renaming an existing model recomputes it and stores the old slug as a
 * redirect.
 */
trait HasCatalogSlug
{
    /** The slug before collision handling, e.g. `slugify(name)`. */
    abstract public function slugBase(): string;

    public static function bootHasCatalogSlug(): void
    {
        static::saving(function (self $model) {
            $needsSlug = blank($model->slug)
                || ($model->exists && $model->isDirty('name') && ! $model->isDirty('slug'));

            if ($needsSlug) {
                $model->slug = app(Slugger::class)->uniqueSlug($model->slugBase(), static::class, $model->exists ? $model->getKey() : null);
            }
        });

        static::saved(function (self $model) {
            if ($model->wasRecentlyCreated || $model->wasChanged('slug')) {
                app(SlugRedirector::class)->rename($model, $model->slug);
            }
        });
    }
}
