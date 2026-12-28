<?php

namespace App\Services\Catalog\Concerns;

/** The text rules of `V.text` in demo/cms-core.js, with the same Bulgarian messages. */
trait ChecksFields
{
    /** Error message for a required/optional text of at most $max characters, or null when it is fine. */
    protected function textError(string $label, mixed $value, int $max, bool $required = true): ?string
    {
        $value = trim((string) ($value ?? ''));

        if ($value === '') {
            return $required ? "Попълнете „{$label}“." : null;
        }

        return mb_strlen($value) > $max ? "„{$label}“ е твърде дълго." : null;
    }

    /** A real calendar date written as YYYY-MM-DD. */
    protected function isDate(string $value): bool
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $m) === 1 && checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
    }
}
