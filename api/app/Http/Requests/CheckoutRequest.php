<?php

namespace App\Http\Requests;

use App\Enums\DeliveryMethod;
use App\Rules\BgPhone;
use App\Rules\Eik;
use App\Services\Orders\CheckoutData;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** The checkout form (segment 14, rules 5, 9 and 14). The address is required only for delivery. */
class CheckoutRequest extends FormRequest
{
    public const TERMS = 'Трябва да приемете общите условия.';

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $clean = [];

        foreach (['name', 'email', 'phone', 'city', 'address', 'company', 'eik', 'notes', 'delivery_method'] as $field) {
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

            $clean[$field] = $value === '' ? null : $value;
        }

        if ($this->headers->has('Idempotency-Key')) {
            $clean['idempotency_key'] = trim((string) $this->header('Idempotency-Key'));
        }

        $this->merge($clean);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['bail', 'required', 'string', 'email:rfc', 'regex:/^\S+@\S+\.\S+$/', 'max:160'],
            'phone' => ['required', 'string', new BgPhone],
            'city' => ['required', 'string', 'max:80'],
            'delivery_method' => ['required', Rule::enum(DeliveryMethod::class)],
            'address' => [Rule::requiredIf(fn () => $this->input('delivery_method') === DeliveryMethod::Delivery->value), 'nullable', 'string', 'max:200'],
            'company' => ['nullable', 'string', 'max:160'],
            'eik' => ['nullable', 'string', new Eik],
            'notes' => ['nullable', 'string', 'max:2000'],
            'terms_accepted' => ['accepted'],
            'vat_shown' => ['nullable', 'boolean'],
            'idempotency_key' => ['nullable', 'uuid'],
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
            'city.required' => 'Въведете град.',
            'address.required' => 'Въведете адрес за доставка.',
            'delivery_method.required' => 'Изберете начин на доставка.',
            'terms_accepted.accepted' => self::TERMS,
            'idempotency_key.uuid' => 'Невалиден идентификатор на заявката.',
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'name' => 'Име и фамилия',
            'email' => 'Имейл',
            'phone' => 'Телефон',
            'city' => 'Град',
            'address' => 'Адрес за доставка',
            'delivery_method' => 'Начин на доставка',
            'company' => 'Фирма',
            'eik' => 'ЕИК',
            'notes' => 'Допълнителна информация',
        ];
    }

    public function checkoutData(): CheckoutData
    {
        return CheckoutData::fromValidated($this->validated());
    }

    public function idempotencyKey(): ?string
    {
        $key = $this->validated('idempotency_key');

        return is_string($key) && $key !== '' ? strtolower($key) : null;
    }
}
