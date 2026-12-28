<?php

namespace App\Enums;

enum CategoryKind: string
{
    case Listing = 'listing';
    case Page = 'page';

    public function label(): string
    {
        return match ($this) {
            self::Listing => 'Списък с продукти',
            self::Page => 'Страница',
        };
    }
}
