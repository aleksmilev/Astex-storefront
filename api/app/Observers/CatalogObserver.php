<?php

namespace App\Observers;

use App\Services\Catalog\CatalogCacheVersion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * Bumps the catalog cache version after any catalog write. Many writes in one transaction
 * (a product with its images and options) bump once, after the commit.
 */
class CatalogObserver
{
    private static bool $pending = false;

    public function saved(Model $model): void
    {
        self::bumpAfterCommit();
    }

    public function deleted(Model $model): void
    {
        self::bumpAfterCommit();
    }

    /** For writes that fire no model events, like syncing a pivot table. */
    public static function bumpAfterCommit(): void
    {
        if (self::$pending) {
            return;
        }

        self::$pending = true;

        // Outside a transaction the commit callback runs at once and clears the flag again.
        DB::afterRollBack(fn () => self::$pending = false);
        DB::afterCommit(function () {
            self::$pending = false;
            app(CatalogCacheVersion::class)->bump();
        });
    }
}
