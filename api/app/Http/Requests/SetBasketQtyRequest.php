<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SetBasketQtyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['qty' => ['required', 'integer', 'min:1', 'max:999']];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['qty' => 'количество'];
    }
}
