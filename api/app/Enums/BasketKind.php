<?php

namespace App\Enums;

enum BasketKind: string
{
    case Cart = 'cart';
    case Quote = 'quote';
    case Favorites = 'favorites';

    public function label(): string
    {
        return match ($this) {
            self::Cart => 'Количка',
            self::Quote => 'Запитване',
            self::Favorites => 'Любими',
        };
    }
}
