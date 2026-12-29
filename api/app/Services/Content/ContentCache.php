<?php

namespace App\Services\Content;

use Closure;
use Illuminate\Support\Facades\Cache;

/**
 * Public content responses (`/api/content`, `/api/info-pages*`, `/api/home`) are cached under the content
 * version (`cache:content:v`). Any content, info page or home layout write bumps it.
 */
class ContentCache
{
    public const KEY = 'cache:content:v';

    public const TTL_SECONDS = 600;

    public function version(): int
    {
        return (int) Cache::get(self::KEY, 1);
    }

    public function bump(): int
    {
        Cache::add(self::KEY, 1);

        return (int) Cache::increment(self::KEY);
    }

    /**
     * @param  array<string, mixed>  $params
     * @param  Closure(): mixed  $fn  must return plain data
     */
    public function remember(string $name, array $params, Closure $fn): mixed
    {
        ksort($params);
        $key = sprintf('content:%d:%s:%s', $this->version(), $name, sha1(json_encode($params, JSON_UNESCAPED_UNICODE)));

        return Cache::remember($key, self::TTL_SECONDS, $fn);
    }
}
