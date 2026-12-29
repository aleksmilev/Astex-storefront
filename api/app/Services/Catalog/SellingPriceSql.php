<?php

namespace App\Services\Catalog;

/**
 * SQL twin of PriceCalculator::productPrice()->selling, for sorting, price buckets and facet counts.
 * Postgres `round(numeric)` and PHP's integer half-away-from-zero rounding agree for the non-negative values used.
 * The date is always a bound parameter: pass `bindings($today)` along with the expression.
 */
final class SellingPriceSql
{
    /** The expression for a `products` row. It contains two `?` placeholders (today, today). */
    public static function expression(string $table = 'products'): string
    {
        return "(CASE WHEN {$table}.discount_kind IS NOT NULL AND {$table}.discount_value > 0
              AND ({$table}.discount_starts_on IS NULL OR {$table}.discount_starts_on <= ?::date)
              AND ({$table}.discount_ends_on IS NULL OR {$table}.discount_ends_on >= ?::date)
            THEN {$table}.price_cents - CASE WHEN {$table}.discount_kind = 'percent'
                THEN round({$table}.price_cents::numeric * LEAST({$table}.discount_value, 10000) / 10000)::int
                ELSE LEAST({$table}.price_cents, {$table}.discount_value) END
            ELSE {$table}.price_cents END)";
    }

    /**
     * @return list<string>
     */
    public static function bindings(string $today): array
    {
        return [$today, $today];
    }
}
