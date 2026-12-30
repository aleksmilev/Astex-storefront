<?php

namespace App\Services\Inquiries;

use App\Filament\Resources\InquiryResource;
use App\Models\Inquiry;

/** Links to an inquiry: the admin detail (emails) and the storefront product page. */
class InquiryLinks
{
    public function adminUrl(Inquiry $inquiry): string
    {
        return InquiryResource::getUrl('view', ['record' => $inquiry], panel: 'admin');
    }

    public function productUrl(string $slug): string
    {
        return rtrim((string) config('app.frontend_url'), '/').'/produkt/'.$slug;
    }
}
