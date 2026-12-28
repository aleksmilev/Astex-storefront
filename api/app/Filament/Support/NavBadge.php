<?php

namespace App\Filament\Support;

use Closure;
use Illuminate\Support\Facades\Cache;

/**
 * Counts for navigation badges ("N нови"). A segment registers a counter under a key
 * (`orders.placed`, `requests.new`); the count is cached for 30 s and 0 shows no badge.
 * Models call `forget()` when the counted state changes.
 */
final class NavBadge
{
    private const TTL_SECONDS = 30;

    /** @var array<string, Closure(): int> */
    private static array $counters = [];

    /** @param Closure(): int $counter */
    public static function register(string $key, Closure $counter): void
    {
        self::$counters[$key] = $counter;
    }

    /** The count, or null for 0 / an unregistered key. */
    public static function count(string $key): ?int
    {
        if (! isset(self::$counters[$key])) {
            return null;
        }

        $count = (int) Cache::remember("nav-badge:{$key}", self::TTL_SECONDS, fn () => (int) (self::$counters[$key])());

        return $count > 0 ? $count : null;
    }

    public static function forget(string $key): void
    {
        Cache::forget("nav-badge:{$key}");
    }
}
