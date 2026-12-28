<?php

namespace App\Filament\Pages\Placeholders;

use App\Filament\Support\Nav;
use App\Filament\Support\PlaceholderPage;

class HomePage extends PlaceholderPage
{
    protected static ?string $navigationLabel = 'Начална страница';

    protected static ?int $navigationSort = Nav::HOME;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-home';
}
