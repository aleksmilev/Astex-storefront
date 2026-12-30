<?php

namespace App\Enums;

/** The kind of website a visitor asks for (website inquiry). */
enum SiteType: string
{
    case Card = 'card';
    case Site = 'site';
    case Shop = 'shop';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Card => 'Визитка',
            self::Site => 'Фирмен сайт',
            self::Shop => 'Онлайн магазин',
            self::Other => 'Друго или промяна по съществуващ сайт',
        };
    }
}
