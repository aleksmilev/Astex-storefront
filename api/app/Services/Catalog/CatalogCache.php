<?php

namespace App\Services\Catalog;

use App\Support\SofiaDate;
use Closure;
use Illuminate\Support\Facades\Cache;

/**
 * Public catalog responses live in the cache store (Redis in dev and prod) under the catalog version
 * (`cache:catalog:v`). Any catalog write, and the Sofia-midnight bump, increments the version, which retires every
 * cached response at once.
 *
 * `/api/home` (segment 06) embeds product cards and must vary on this version and on its own content version.
 */
class CatalogCache
{
    public const TTL_SECONDS = 600;

    public function __construct(private readonly CatalogCacheVersion $version) {}

    public function version(): int
    {
        return $this->version->current();
    }

    public function bump(): void
    {
        $this->version->bump();
    }

    /**
     * @param  array<string, mixed>  $params  everything the response depends on, in any key order
     */
    public function key(string $name, array $params): string
    {
        $params = $this->sorted($params);

        return sprintf('catalog:%d:%s:%s', $this->version(), $name, sha1(json_encode($params, JSON_UNESCAPED_UNICODE).SofiaDate::today()));
    }

    /**
     * @param  array<string, mixed>  $params
     * @param  Closure(): mixed  $fn  must return plain data (arrays, strings), never models
     */
    public function remember(string $name, array $params, Closure $fn): mixed
    {
        return Cache::remember($this->key($name, $params), self::TTL_SECONDS, $fn);
    }

    /** @param  array<mixed>  $value */
    private function sorted(array $value): array
    {
        foreach ($value as $k => $v) {
            if (is_array($v)) {
                $value[$k] = $this->sorted($v);
            }
        }

        if (! array_is_list($value)) {
            ksort($value);
        }

        return $value;
    }
}
