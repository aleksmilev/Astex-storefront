<?php

namespace App\Filament\Pages\Placeholders;

use App\Filament\Support\Nav;
use App\Filament\Support\PlaceholderPage;

class Products extends PlaceholderPage
{
    protected static ?string $navigationLabel = 'Продукти';

    protected static ?int $navigationSort = Nav::PRODUCTS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-computer-desktop';
}
