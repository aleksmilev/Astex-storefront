<?php

namespace App\Filament\Pages\Placeholders;

use App\Filament\Support\Nav;
use App\Filament\Support\PlaceholderPage;

class Promotions extends PlaceholderPage
{
    protected static ?string $navigationLabel = 'Промоции';

    protected static ?int $navigationSort = Nav::PROMOTIONS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-tag';
}
