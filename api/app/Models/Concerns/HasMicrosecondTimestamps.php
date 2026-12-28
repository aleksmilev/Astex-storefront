<?php

namespace App\Models\Concerns;

/**
 * For models whose `updated_at` is an optimistic-lock token (products, orders, inquiries).
 * Eloquent writes timestamps without fractions by default, so two saves in the same second would
 * carry the same token. With this trait (and `timestampsTz(6)` in the migration) every save gets a new one.
 */
trait HasMicrosecondTimestamps
{
    public function getDateFormat(): string
    {
        return 'Y-m-d H:i:s.uP';
    }
}
