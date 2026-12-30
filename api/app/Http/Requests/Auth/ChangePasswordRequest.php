<?php

namespace App\Http\Requests\Auth;

use App\Rules\CustomerPassword;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Hash;

/** Password change (rule 27). Each field stops at its first failure; the client shows the first message. */
class ChangePasswordRequest extends FormRequest
{
    public const WRONG_CURRENT = 'Текущата парола е грешна.';

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $customer = $this->user('customer');

        return [
            'current_password' => [
                'bail', 'required', 'string',
                fn (string $attribute, mixed $value, \Closure $fail) => Hash::check((string) $value, (string) $customer?->password)
                    ?: $fail(self::WRONG_CURRENT),
            ],
            'password_confirmation' => ['bail', 'required', 'same:password'],
            'password' => CustomerPassword::rules($customer?->email),
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'current_password.required' => self::WRONG_CURRENT,
            'password_confirmation.required' => 'Повторете паролата.',
            'password_confirmation.same' => CustomerPassword::MISMATCH,
            ...CustomerPassword::messages(),
        ];
    }
}
