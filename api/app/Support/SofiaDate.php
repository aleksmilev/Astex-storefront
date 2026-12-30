<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * Business time helpers. Timestamps are stored in UTC; business dates (promotions,
 * "today", date filters) are calendar dates in Europe/Sofia (config shop.business_timezone).
 * Mirrors sofiaDate() and fmtDateTime() in demo/cms-core.js.
 */
final class SofiaDate
{
    private static function zone(): string
    {
        return (string) config('shop.business_timezone');
    }

    private static function sofia(CarbonInterface|string $ts): CarbonImmutable
    {
        $instant = $ts instanceof CarbonInterface
            ? CarbonImmutable::instance($ts)
            : CarbonImmutable::parse($ts, 'UTC');

        return $instant->setTimezone(self::zone());
    }

    /** Today's date in Sofia, `YYYY-MM-DD`. */
    public static function today(): string
    {
        return CarbonImmutable::now(self::zone())->format('Y-m-d');
    }

    /** The Sofia calendar date (`YYYY-MM-DD`) of a UTC instant. Strings without an offset are read as UTC. */
    public static function toDate(CarbonInterface|string $ts): string
    {
        return self::sofia($ts)->format('Y-m-d');
    }

    /** `dd.mm.yy, HH:mm` in Sofia, e.g. `28.12.26, 17:05`. Empty for null. */
    public static function format(CarbonInterface|string|null $ts): string
    {
        return $ts === null ? '' : self::sofia($ts)->format('d.m.y, H:i');
    }

    /** `dd.mm.yyyy HH:mm` in Sofia, e.g. `28.12.2026 17:05` (emails). Empty for null. */
    public static function formatDateTime(CarbonInterface|string|null $ts): string
    {
        return $ts === null ? '' : self::sofia($ts)->format('d.m.Y H:i');
    }

    /** `dd.mm.yyyy` for a `YYYY-MM-DD` date or a timestamp (a timestamp is converted to its Sofia date first). */
    public static function formatDate(CarbonInterface|string|null $date): string
    {
        if ($date === null || $date === '') {
            return '';
        }

        if (is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            return CarbonImmutable::createFromFormat('!Y-m-d', $date, self::zone())->format('d.m.Y');
        }

        return self::sofia($date)->format('d.m.Y');
    }

    /** First instant (UTC) of a Sofia date. Use as an inclusive lower bound of a date filter. */
    public static function startOfDayUtc(string $date): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $date, self::zone())
            ->startOfDay()
            ->setTimezone('UTC');
    }

    /** Last instant (UTC) of a Sofia date. Use as an inclusive upper bound of a date filter. */
    public static function endOfDayUtc(string $date): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $date, self::zone())
            ->endOfDay()
            ->setTimezone('UTC');
    }
}
