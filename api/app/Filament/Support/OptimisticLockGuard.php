<?php

namespace App\Filament\Support;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * The comparison behind OptimisticLock. A token is the record's `updated_at` with microseconds, in UTC.
 * Usable outside Filament pages (services, modal actions).
 */
final class OptimisticLockGuard
{
    public static function token(Model $record): string
    {
        return self::format($record->getAttribute('updated_at'));
    }

    /** The token currently in the database, or null when the row is gone. */
    public static function currentToken(Model $record): ?string
    {
        $value = $record->newQuery()->whereKey($record->getKey())->value('updated_at');

        return $value === null ? null : self::format($value);
    }

    public static function isFresh(Model $record, ?string $expected): bool
    {
        return $expected !== null && $expected === self::currentToken($record);
    }

    /** @throws StaleRecordException */
    public static function assertFresh(Model $record, ?string $expected): void
    {
        if (! self::isFresh($record, $expected)) {
            throw new StaleRecordException;
        }
    }

    private static function format(CarbonInterface|string $value): string
    {
        return Carbon::parse($value)->utc()->format('Y-m-d\TH:i:s.u\Z');
    }
}
