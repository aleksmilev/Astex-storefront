<?php

namespace App\Http\Requests;

use App\Services\Baskets\AddLine;
use Illuminate\Foundation\Http\FormRequest;

class AddCartItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            // A pack id alone reports only the pack message, not a missing product.
            'pack_id' => ['prohibited'],
            'product_id' => ['required_without:pack_id', 'integer'],
            'choice_ids' => ['nullable', 'array'],
            'choice_ids.*' => ['integer'],
            'qty' => ['nullable', 'integer', 'min:1', 'max:999'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['pack_id.prohibited' => 'Пакетите се добавят само в запитване за оферта.'];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['product_id' => 'продукт', 'choice_ids' => 'опции', 'choice_ids.*' => 'опция', 'qty' => 'количество'];
    }

    public function toLine(): AddLine
    {
        return new AddLine(
            productId: (int) $this->validated('product_id'),
            choiceIds: array_map('intval', $this->validated('choice_ids') ?? []),
            qty: (int) ($this->validated('qty') ?? 1),
        );
    }
}
