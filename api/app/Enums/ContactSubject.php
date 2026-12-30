<?php

namespace App\Enums;

/** The subject select of the contact form. */
enum ContactSubject: string
{
    case Products = 'products';
    case Delivery = 'delivery';
    case Service = 'service';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Products => 'Продукти и оферти',
            self::Delivery => 'Доставка',
            self::Service => 'Сервиз',
            self::Other => 'Друг въпрос',
        };
    }
}
