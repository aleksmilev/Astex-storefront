<?php

namespace App\Enums;

enum DiscountDisplay: string
{
    case Percent = 'percent';
    case Amount = 'amount';

    public function label(): string
    {
        return match ($this) {
            self::Percent => 'Процент (−15%)',
            self::Amount => 'Сума (−10,00 €)',
        };
    }
}
