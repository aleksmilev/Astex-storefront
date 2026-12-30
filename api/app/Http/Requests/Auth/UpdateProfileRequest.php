<?php

namespace App\Http\Requests\Auth;

use App\Rules\BgPhone;
use App\Rules\Eik;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** The profile form. Values are trimmed, empty strings become null, the ЕИК loses its spaces. */
class UpdateProfileRequest extends FormRequest
{
    public const FIELDS = ['name', 'email', 'phone', 'city', 'address', 'company', 'eik'];

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $clean = [];

        foreach (self::FIELDS as $field) {
            if (! $this->has($field)) {
                continue;
            }

            $value = $this->input($field);
            if (! is_string($value)) {
                continue;
            }

            $value = trim($value);
            if ($field === 'email') {
                $value = mb_strtolower($value);
            } elseif ($field === 'eik') {
                $value = preg_replace('/\s+/u', '', $value) ?? $value;
            }

            $clean[$field] = $value === '' && ! in_array($field, ['name', 'email'], true) ? null : $value;
        }

        $this->merge($clean);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => [
                'bail', 'required', 'string', 'email:rfc', 'regex:/^\S+@\S+\.\S+$/', 'max:160',
                Rule::unique('customers', 'email')->ignore($this->user('customer')?->getKey()),
            ],
            'phone' => ['nullable', 'string', new BgPhone],
            'city' => ['nullable', 'string', 'max:80'],
            'address' => ['nullable', 'string', 'max:200'],
            'company' => ['nullable', 'string', 'max:160'],
            'eik' => ['nullable', 'string', new Eik],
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
            'email.unique' => RegisterRequest::DUPLICATE_EMAIL,
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'name' => 'Име и фамилия', 'city' => 'Град', 'address' => 'Адрес за доставка', 'company' => 'Фирма',
        ];
    }
}
