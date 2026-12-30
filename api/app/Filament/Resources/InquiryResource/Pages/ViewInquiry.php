<?php

namespace App\Filament\Resources\InquiryResource\Pages;

use App\Filament\Resources\InquiryResource;
use App\Models\Inquiry;
use App\Support\SofiaDate;
use Filament\Resources\Pages\ViewRecord;
use Illuminate\Contracts\Support\Htmlable;

/** The inquiry detail. Task 12.5 adds the customer data, items, processing form and history. */
class ViewInquiry extends ViewRecord
{
    protected static string $resource = InquiryResource::class;

    public function getTitle(): string|Htmlable
    {
        /** @var Inquiry $inquiry */
        $inquiry = $this->getRecord();

        return "{$inquiry->kind->label()} {$inquiry->number}";
    }

    public function getSubheading(): string|Htmlable|null
    {
        /** @var Inquiry $inquiry */
        $inquiry = $this->getRecord();

        return 'Получено на '.SofiaDate::format($inquiry->created_at);
    }
}
