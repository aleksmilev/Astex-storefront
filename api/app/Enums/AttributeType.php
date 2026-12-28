<?php

namespace App\Enums;

enum AttributeType: string
{
    case Enum = 'enum';
    case Number = 'number';
    case Boolean = 'boolean';
    case Text = 'text';

    public function label(): string
    {
        return match ($this) {
            self::Enum => 'Списък от стойности',
            self::Number => 'Число',
            self::Boolean => 'Да/Не',
            self::Text => 'Текст',
        };
    }
}
