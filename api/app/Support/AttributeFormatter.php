<?php

namespace App\Support;

use App\Enums\AttributeType;
use App\Models\CategoryAttribute;

/** Bulgarian labels for structured attribute values (filter facets, spec table). */
final class AttributeFormatter
{
    /** `16` + unit GB → "16 GB"; `15.6` → "15,6"; booleans → "Да"/"Не"; enum and text as stored. */
    public static function label(CategoryAttribute $attribute, string $value): string
    {
        return match ($attribute->type) {
            AttributeType::Boolean => in_array(strtolower($value), ['true', '1'], true) ? 'Да' : 'Не',
            AttributeType::Number => self::number($value).($attribute->unit ? ' '.$attribute->unit : ''),
            default => $value,
        };
    }

    public static function number(string $value): string
    {
        if (! is_numeric($value)) {
            return $value;
        }

        $text = number_format((float) $value, 2, ',', ' ');

        return str_contains($text, ',') ? rtrim(rtrim($text, '0'), ',') : $text;
    }
}
