<?php

namespace App\Http\Requests\Inquiries;

use App\Enums\ContactSubject;
use App\Enums\InquiryKind;
use Illuminate\Validation\Rule;

class StoreContactInquiryRequest extends InquiryRequest
{
    public function kind(): InquiryKind
    {
        return InquiryKind::Contact;
    }

    protected function kindRules(): array
    {
        return [
            'subject' => ['required', Rule::enum(ContactSubject::class)],
            'message' => ['required', 'string', 'max:5000'],
        ];
    }

    public function attributes(): array
    {
        return ['subject' => 'Тема'];
    }
}
