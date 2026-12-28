<?php

namespace App\Filament\Support;

use Filament\Pages\Page;

/**
 * A navigation entry for a section that a later segment builds. That segment replaces the subclass
 * with the real resource and deletes the placeholder class.
 */
abstract class PlaceholderPage extends Page
{
    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected string $view = 'filament.pages.placeholder';

    public function getHeading(): string
    {
        return static::getNavigationLabel();
    }
}
