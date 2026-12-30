<?php

namespace App\Http\Requests\Inquiries;

use App\Enums\InquiryKind;
use App\Services\Baskets\BasketOwner;
use App\Services\Inquiries\InquiryService;

class StoreQuoteInquiryRequest extends InquiryRequest
{
    public function kind(): InquiryKind
    {
        return InquiryKind::Quote;
    }

    /** The owner's quote list has no sendable line, so the request must say what is needed. */
    public function quoteIsEmpty(): bool
    {
        return ! app(InquiryService::class)->quoteHasItems(BasketOwner::fromRequest($this));
    }

    protected function kindRules(): array
    {
        return [
            'phone' => ['required', 'string', self::PHONE_RULE],
            'message' => [$this->quoteIsEmpty() ? 'required' : 'nullable', 'string', 'max:5000'],
        ];
    }

    public function attributes(): array
    {
        return ['message' => 'Какво ви е необходимо?'];
    }
}
