<?php

namespace App\Filament\Pages\Placeholders;

use App\Filament\Support\HasNavBadge;
use App\Filament\Support\Nav;
use App\Filament\Support\PlaceholderPage;

class Orders extends PlaceholderPage
{
    use HasNavBadge;

    protected static string $navBadgeKey = 'orders.placed';

    protected static ?string $navigationLabel = 'Поръчки';

    protected static ?int $navigationSort = Nav::ORDERS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-shopping-bag';
}
