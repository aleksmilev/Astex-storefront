<?php

namespace App\Rules;

/**
 * Customer password policy (general plan 9.18): 8 to 200 characters, not equal to the email.
 * Shared by registration, password reset and password change.
 */
final class CustomerPassword
{
    public const MIN_LENGTH = 8;

    public const MAX_LENGTH = 200;

    public const TOO_SHORT = 'Паролата трябва да е поне 8 знака.';

    public const TOO_LONG = 'Паролата е твърде дълга.';

    public const MISMATCH = 'Паролите не съвпадат.';

    /** @return list<mixed> */
    public static function rules(?string $email): array
    {
        return ['bail', 'required', 'string', 'min:'.self::MIN_LENGTH, 'max:'.self::MAX_LENGTH, new NotEqualToEmail($email)];
    }

    /** @return array<string, string> messages for a request whose password field is `$field` */
    public static function messages(string $field = 'password'): array
    {
        return [
            "{$field}.required" => 'Въведете парола.',
            "{$field}.min" => self::TOO_SHORT,
            "{$field}.max" => self::TOO_LONG,
        ];
    }
}
