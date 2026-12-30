<?php

namespace App\Http\Requests\Inquiries;

use App\Enums\InquiryKind;
use App\Models\Product;
use Closure;

class StoreQuestionInquiryRequest extends InquiryRequest
{
    public const PRODUCT_UNAVAILABLE = 'Продуктът не е наличен.';

    public function kind(): InquiryKind
    {
        return InquiryKind::Question;
    }

    protected function kindRules(): array
    {
        return [
            'phone' => $this->optionalPhone(),
            'product_id' => ['bail', 'required', 'integer', function (string $attribute, mixed $value, Closure $fail): void {
                if (! Product::query()->visible()->whereKey($value)->exists()) {
                    $fail(self::PRODUCT_UNAVAILABLE);
                }
            }],
            'message' => ['required', 'string', 'max:5000'],
        ];
    }

    public function attributes(): array
    {
        return ['message' => 'Вашият въпрос', 'product_id' => 'Продукт'];
    }
}
