<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class ForgotPasswordRequest extends FormRequest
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
        return ['email' => ['bail', 'required', 'string', 'email:rfc', 'regex:/^\S+@\S+\.\S+$/', 'max:160']];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'email.required' => 'Въведете имейл.',
            'email.email' => 'Въведете валиден имейл.',
            'email.regex' => 'Въведете валиден имейл.',
        ];
    }
}
