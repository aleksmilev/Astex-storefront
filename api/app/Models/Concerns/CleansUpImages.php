<?php

namespace App\Models\Concerns;

use App\Models\Category;
use App\Models\Pack;
use App\Models\ProductImage;
use App\Services\Media\ImageStorage;
use Illuminate\Support\Facades\DB;

/**
 * Deletes a model's old image files when its image is replaced or the row is deleted, after the
 * transaction commits, and only when no other row still uses the same stored path (dedupe).
 * Replacing a path resets the variants unless the caller sets new ones.
 */
trait CleansUpImages
{
    /** @return array<string, string> path column => variants column */
    abstract public static function imageColumns(): array;

    /** Old files noted before a write, by model instance: [path, variants] pairs. */
    private static ?\WeakMap $staleImages = null;

    public static function bootCleansUpImages(): void
    {
        static::$staleImages ??= new \WeakMap;

        // Before the write: reset stale variants, and note the files that are about to be orphaned.
        // Variants are read from the database, because the instance in hand may be out of date
        // (the queued job fills them in on another instance).
        static::updating(function ($model) {
            foreach (static::imageColumns() as $pathColumn => $variantsColumn) {
                if (! $model->isDirty($pathColumn)) {
                    continue;
                }

                self::noteStale($model, $pathColumn, $variantsColumn);

                if (! $model->isDirty($variantsColumn)) {
                    $model->{$variantsColumn} = null;
                }
            }
        });

        static::deleting(function ($model) {
            foreach (static::imageColumns() as $pathColumn => $variantsColumn) {
                self::noteStale($model, $pathColumn, $variantsColumn);
            }
        });

        // After the write, so the reference check sees the new state.
        static::updated(fn ($model) => self::flushStale($model));
        static::deleted(fn ($model) => self::flushStale($model));
    }

    private static function noteStale($model, string $pathColumn, string $variantsColumn): void
    {
        $row = static::query()->whereKey($model->getKey())->first([$pathColumn, $variantsColumn]);
        $path = $row?->getRawOriginal($pathColumn);

        if ($path) {
            $notes = self::$staleImages[$model] ?? [];
            $notes[] = [$path, self::decodeVariants($row->getRawOriginal($variantsColumn))];
            self::$staleImages[$model] = $notes;
        }
    }

    private static function flushStale($model): void
    {
        foreach (self::$staleImages[$model] ?? [] as [$path, $variants]) {
            static::scheduleImageCleanup($path, $variants);
        }

        unset(self::$staleImages[$model]);
    }

    private static function decodeVariants(mixed $value): ?array
    {
        return is_string($value) ? json_decode($value, true) : $value;
    }

    private static function scheduleImageCleanup(?string $path, ?array $variants): void
    {
        if (! $path) {
            return;
        }

        DB::afterCommit(function () use ($path, $variants) {
            if (self::pathIsReferenced($path)) {
                return;
            }

            app(ImageStorage::class)->delete($path, $variants ?: null);
        });
    }

    private static function pathIsReferenced(string $path): bool
    {
        return ProductImage::query()->where('path', $path)->exists()
            || Category::query()->where('image_path', $path)->exists()
            || Pack::query()->where('image_path', $path)->exists();
    }
}
