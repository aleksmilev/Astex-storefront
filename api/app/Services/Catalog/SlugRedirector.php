<?php

namespace App\Services\Catalog;

use App\Models\Category;
use App\Models\Product;
use App\Models\SlugRedirect;
use Illuminate\Database\Eloquent\Model;
use InvalidArgumentException;

/** Keeps old product/category URLs alive after renames (`slug_redirects`). */
class SlugRedirector
{
    private const TYPES = [
        'product' => Product::class,
        'category' => Category::class,
    ];

    public static function typeOf(Model $model): string
    {
        $type = array_search($model::class, self::TYPES, true);

        return $type !== false ? $type : throw new InvalidArgumentException('Unsupported slug entity: '.$model::class);
    }

    /**
     * Call when $model's slug is changing to (or has just become) $newSlug. The slug still persisted
     * (`getOriginal('slug')`) is stored as a redirect to the entity, and any redirect that used the
     * new slug is removed, because the slug is a live URL again.
     */
    public function rename(Model $model, string $newSlug): void
    {
        $type = self::typeOf($model);
        $old = $model->getOriginal('slug');

        SlugRedirect::query()->where('entity_type', $type)->where('old_slug', $newSlug)->delete();

        if ($old !== null && $old !== '' && $old !== $newSlug) {
            SlugRedirect::query()->updateOrCreate(
                ['entity_type' => $type, 'old_slug' => $old],
                ['entity_id' => $model->getKey()],
            );
        }
    }

    /** The entity with this current slug, else the one an old slug redirects to. */
    public function resolve(string $type, string $slug): ?ResolvedSlug
    {
        $class = self::TYPES[$type] ?? throw new InvalidArgumentException("Unknown slug type: $type");

        if ($model = $class::query()->where('slug', $slug)->first()) {
            return new ResolvedSlug($model, false);
        }

        $redirect = SlugRedirect::query()->where('entity_type', $type)->where('old_slug', $slug)->first();
        $model = $redirect ? $class::query()->find($redirect->entity_id) : null;

        return $model ? new ResolvedSlug($model, true) : null;
    }
}
