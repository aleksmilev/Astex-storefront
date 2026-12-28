<?php

namespace App\Filament\Pages\Placeholders;

use App\Filament\Support\Nav;
use App\Filament\Support\PlaceholderPage;

class Inquiries extends PlaceholderPage
{
    protected static ?string $navigationLabel = 'Запитвания';

    protected static ?int $navigationSort = Nav::INQUIRIES;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-envelope';
}
