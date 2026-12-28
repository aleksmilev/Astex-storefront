<?php

namespace App\Filament\Pages\Placeholders;

use App\Filament\Support\Nav;
use App\Filament\Support\PlaceholderPage;

class Orders extends PlaceholderPage
{
    protected static ?string $navigationLabel = 'Поръчки';

    protected static ?int $navigationSort = Nav::ORDERS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-shopping-bag';
}
