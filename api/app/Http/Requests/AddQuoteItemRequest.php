<?php

namespace App\Http\Requests;

use App\Services\Baskets\AddLine;
use Illuminate\Foundation\Http\FormRequest;

/** Exactly one of `product_id` or `pack_id`. Options only make sense for a product (the service refuses them on a pack). */
class AddQuoteItemRequest extends FormRequest
{
    private const EITHER = 'Посочете продукт или пакет.';

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'product_id' => ['required_without:pack_id', 'prohibits:pack_id', 'nullable', 'integer'],
            'pack_id' => ['nullable', 'integer'],
            'choice_ids' => ['nullable', 'array'],
            'choice_ids.*' => ['integer'],
            'qty' => ['nullable', 'integer', 'min:1', 'max:999'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'product_id.required_without' => self::EITHER,
            'product_id.prohibits' => self::EITHER,
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['product_id' => 'продукт', 'pack_id' => 'пакет', 'choice_ids' => 'опции', 'choice_ids.*' => 'опция', 'qty' => 'количество'];
    }

    public function toLine(): AddLine
    {
        return new AddLine(
            productId: $this->validated('product_id') !== null ? (int) $this->validated('product_id') : null,
            packId: $this->validated('pack_id') !== null ? (int) $this->validated('pack_id') : null,
            choiceIds: array_map('intval', $this->validated('choice_ids') ?? []),
            qty: (int) ($this->validated('qty') ?? 1),
        );
    }
}
