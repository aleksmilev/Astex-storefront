<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Admin password policy (segment 02, rule 10.4-10.5): 12 to 200 characters, not equal to the email.
 */
class AdminPassword implements ValidationRule
{
    public const MIN_LENGTH = 12;

    public const MAX_LENGTH = 200;

    public const TOO_SHORT = 'Паролата трябва да е поне 12 знака.';

    public const SAME_AS_EMAIL = 'Паролата не може да съвпада с имейла.';

    public function __construct(private readonly ?string $email) {}

    /** The first violated rule as a Bulgarian message, or null when the password is fine. */
    public static function violation(string $password, ?string $email): ?string
    {
        $length = mb_strlen($password);

        if ($length < self::MIN_LENGTH || $length > self::MAX_LENGTH) {
            return self::TOO_SHORT;
        }

        if ($email !== null && $email !== '' && mb_strtolower($password) === mb_strtolower(trim($email))) {
            return self::SAME_AS_EMAIL;
        }

        return null;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($message = self::violation((string) $value, $this->email)) {
            $fail($message);
        }
    }
}
