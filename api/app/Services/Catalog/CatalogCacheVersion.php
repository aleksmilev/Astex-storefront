<?php

namespace App\Services\Catalog;

use Illuminate\Support\Facades\Cache;

/**
 * Version number in the cache store (Redis in prod). Public catalog responses include it in their
 * cache keys, so bumping it invalidates them all at once.
 */
class CatalogCacheVersion
{
    public const KEY = 'cache:catalog:v';

    public function current(): int
    {
        return (int) Cache::get(self::KEY, 1);
    }

    public function bump(): int
    {
        // add() seeds the counter at the default (1) so the first bump returns 2, never a repeat of 1.
        Cache::add(self::KEY, 1);

        return (int) Cache::increment(self::KEY);
    }
}
