<?php

namespace App\Filament\Widgets;

use App\Filament\Pages\Placeholders\Orders;
use App\Filament\Resources\InquiryResource;
use Filament\Widgets\Widget;

class WelcomeWidget extends Widget
{
    protected static bool $isLazy = false;

    protected string $view = 'filament.widgets.welcome';

    protected int|string|array $columnSpan = 'full';

    /** @return array<string, mixed> */
    protected function getViewData(): array
    {
        return [
            'name' => auth('admin')->user()?->name,
            'ordersUrl' => Orders::getUrl(),
            'inquiriesUrl' => InquiryResource::getUrl('index'),
        ];
    }
}
