<?php

namespace App\Services\Inquiries;

use App\Models\Inquiry;
use Filament\Facades\Filament;

/** Links to an inquiry: the admin detail (emails) and the storefront product page. */
class InquiryLinks
{
    public function adminUrl(Inquiry $inquiry): string
    {
        return rtrim(Filament::getPanel('admin')->getUrl() ?? '', '/').'/inquiries/'.$inquiry->id;
    }

    public function productUrl(string $slug): string
    {
        return rtrim((string) config('app.frontend_url'), '/').'/produkt/'.$slug;
    }
}
