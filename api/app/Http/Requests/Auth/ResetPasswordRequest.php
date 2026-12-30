<?php

namespace App\Http\Requests\Auth;

use App\Http\Controllers\Api\Auth\PasswordResetController;
use App\Rules\CustomerPassword;
use Illuminate\Foundation\Http\FormRequest;

class ResetPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => mb_strtolower(trim($this->input('email')))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $email = is_string($this->input('email')) ? $this->input('email') : null;

        return [
            'token' => ['required', 'string', 'max:200'],
            'email' => ['required', 'string', 'max:160'],
            'password' => CustomerPassword::rules($email),
            'password_confirmation' => ['required', 'same:password'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'token.required' => PasswordResetController::INVALID_LINK,
            'email.required' => PasswordResetController::INVALID_LINK,
            'password_confirmation.required' => 'Повторете паролата.',
            'password_confirmation.same' => CustomerPassword::MISMATCH,
            ...CustomerPassword::messages(),
        ];
    }
}
