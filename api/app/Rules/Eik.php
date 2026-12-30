<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** A company ЕИК: digits only, 9 or 13 of them. Callers strip spaces first. */
class Eik implements ValidationRule
{
    public const PATTERN = '/^(\d{9}|\d{13})$/';

    public const MESSAGE = 'ЕИК трябва да съдържа 9 или 13 цифри.';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || preg_match(self::PATTERN, $value) !== 1) {
            $fail(self::MESSAGE);
        }
    }
}
