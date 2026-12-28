<?php

namespace App\Filament\Pages\Placeholders;

use App\Filament\Support\HasNavBadge;
use App\Filament\Support\Nav;
use App\Filament\Support\PlaceholderPage;

class Inquiries extends PlaceholderPage
{
    use HasNavBadge;

    protected static string $navBadgeKey = 'requests.new';

    protected static ?string $navigationLabel = 'Запитвания';

    protected static ?int $navigationSort = Nav::INQUIRIES;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-envelope';
}
