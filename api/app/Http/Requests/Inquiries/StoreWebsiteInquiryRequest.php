<?php

namespace App\Http\Requests\Inquiries;

use App\Enums\InquiryKind;
use App\Enums\SiteType;
use Illuminate\Validation\Rule;

class StoreWebsiteInquiryRequest extends InquiryRequest
{
    public function kind(): InquiryKind
    {
        return InquiryKind::Website;
    }

    protected function kindRules(): array
    {
        return [
            'phone' => $this->optionalPhone(),
            'site_type' => ['required', Rule::enum(SiteType::class)],
            'message' => ['required', 'string', 'max:5000'],
        ];
    }

    public function attributes(): array
    {
        return ['message' => 'Описание'];
    }
}
