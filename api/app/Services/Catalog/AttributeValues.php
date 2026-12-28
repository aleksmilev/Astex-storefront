<?php

namespace App\Services\Catalog;

use App\Enums\AttributeType;
use App\Models\Category;

/**
 * Turns raw attribute form input into the stored shape of `products.attribute_values` (general plan §9.1):
 * a scalar, or `{value, display}` when a display text is given. Keys the category does not define are
 * dropped, empty values are dropped, numbers are cast.
 */
class AttributeValues
{
    /**
     * @param  array<string, mixed>  $raw  `{key: scalar | {value, display}}`
     * @return array<string, mixed>
     */
    public function normalize(Category $category, array $raw): array
    {
        $out = [];

        foreach ($category->attributeDefinitions as $definition) {
            if (! array_key_exists($definition->key, $raw)) {
                continue;
            }

            $entry = $raw[$definition->key];
            $value = $this->cast($definition->type, is_array($entry) ? ($entry['value'] ?? null) : $entry);

            if ($value === null) {
                continue;
            }

            $display = is_array($entry) ? trim((string) ($entry['display'] ?? '')) : '';
            $out[$definition->key] = $display !== '' ? ['value' => $value, 'display' => $display] : $value;
        }

        return $out;
    }

    /** True when $value can be stored as a number: the validator uses this before normalizing. */
    public function isNumeric(mixed $value): bool
    {
        return $this->toNumber($value) !== null;
    }

    private function cast(AttributeType $type, mixed $value): int|float|string|bool|null
    {
        if ($value === null || (is_string($value) && trim($value) === '')) {
            return null;
        }

        return match ($type) {
            AttributeType::Number => $this->toNumber($value),
            AttributeType::Boolean => $this->toBool($value),
            AttributeType::Enum, AttributeType::Text => trim((string) $value),
        };
    }

    private function toNumber(mixed $value): int|float|null
    {
        if (is_int($value) || is_float($value)) {
            return $value;
        }

        if (! is_string($value)) {
            return null;
        }

        $clean = str_replace(',', '.', preg_replace('/\s+/u', '', $value) ?? '');

        if (! preg_match('/^[+-]?\d+(\.\d+)?$/', $clean)) {
            return null;
        }

        $number = (float) $clean;

        return floor($number) === $number && abs($number) < PHP_INT_MAX ? (int) $number : $number;
    }

    private function toBool(mixed $value): ?bool
    {
        if (is_bool($value)) {
            return $value;
        }

        return match (mb_strtolower(trim((string) $value))) {
            '1', 'true', 'да', 'yes' => true,
            '0', 'false', 'не', 'no' => false,
            default => null,
        };
    }
}
