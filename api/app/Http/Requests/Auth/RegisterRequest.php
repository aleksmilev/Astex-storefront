<?php

namespace App\Http\Requests\Auth;

use App\Rules\CustomerPassword;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Registration: four fields, as in the demo. The email is trimmed and lowercased before validation. */
class RegisterRequest extends FormRequest
{
    public const DUPLICATE_EMAIL = 'Вече има профил с този имейл. Влезте или възстановете паролата си.';

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => mb_strtolower(trim($this->input('email')))]);
        }

        if (is_string($this->input('name'))) {
            $this->merge(['name' => trim($this->input('name'))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $email = is_string($this->input('email')) ? $this->input('email') : null;

        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => [
                'bail', 'required', 'string', 'email:rfc', 'regex:/^\S+@\S+\.\S+$/', 'max:160',
                Rule::unique('customers', 'email'),
            ],
            'password' => CustomerPassword::rules($email),
            'password_confirmation' => ['required', 'same:password'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'name.required' => 'Въведете име и фамилия.',
            'email.required' => 'Въведете имейл.',
            'email.email' => 'Въведете валиден имейл.',
            'email.regex' => 'Въведете валиден имейл.',
            'email.unique' => self::DUPLICATE_EMAIL,
            'password_confirmation.required' => 'Повторете паролата.',
            'password_confirmation.same' => CustomerPassword::MISMATCH,
            ...CustomerPassword::messages(),
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['name' => 'Име и фамилия', 'password_confirmation' => 'Повторете паролата'];
    }
}
