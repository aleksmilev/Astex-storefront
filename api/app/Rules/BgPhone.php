<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** A phone number as the demo accepts it (`V.phone`): digits, spaces and + - ( ), 6 to 20 characters. */
class BgPhone implements ValidationRule
{
    public const PATTERN = '/^[0-9 +\-()]{6,20}$/';

    public const MESSAGE = 'Въведете валиден телефон.';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || preg_match(self::PATTERN, $value) !== 1) {
            $fail(self::MESSAGE);
        }
    }
}
