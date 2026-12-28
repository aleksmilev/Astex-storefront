<?php

namespace App\Filament\Pages\Placeholders;

use App\Filament\Support\Nav;
use App\Filament\Support\PlaceholderPage;

class Categories extends PlaceholderPage
{
    protected static ?string $navigationLabel = 'Категории';

    protected static ?int $navigationSort = Nav::CATEGORIES;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-squares-2x2';
}
