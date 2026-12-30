<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** A password must not be the account's email (compared case-insensitively). */
class NotEqualToEmail implements ValidationRule
{
    public const MESSAGE = 'Паролата не може да съвпада с имейла.';

    public function __construct(private readonly ?string $email) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($this->email !== null && $this->email !== '' && mb_strtolower((string) $value) === mb_strtolower(trim($this->email))) {
            $fail(self::MESSAGE);
        }
    }
}
