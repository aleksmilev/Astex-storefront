<?php

namespace App\Enums;

enum DiscountStatus: string
{
    case None = 'none';
    case Scheduled = 'scheduled';
    case Active = 'active';
    case Expired = 'expired';

    public function label(): string
    {
        return match ($this) {
            self::None => 'Без намаление',
            self::Scheduled => 'Планирана',
            self::Active => 'Активна',
            self::Expired => 'Изтекла',
        };
    }
}
