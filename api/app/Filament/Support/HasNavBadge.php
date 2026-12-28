<?php

namespace App\Filament\Support;

use Illuminate\Contracts\Support\Htmlable;

/**
 * For resources and pages: `use HasNavBadge; protected static string $navBadgeKey = 'orders.placed';`
 * Shows the registered count as a warning badge with the tooltip "{N} нови".
 */
trait HasNavBadge
{
    public static function getNavigationBadge(): ?string
    {
        $count = NavBadge::count(static::$navBadgeKey);

        return $count === null ? null : (string) $count;
    }

    public static function getNavigationBadgeColor(): string|array|null
    {
        return 'warning';
    }

    public static function getNavigationBadgeTooltip(): string|Htmlable|null
    {
        $count = NavBadge::count(static::$navBadgeKey);

        return $count === null ? null : "{$count} нови";
    }
}
