<?php

namespace App\Services\Catalog;

use App\Models\CategoryAttribute;
use App\Models\Product;
use App\Support\AttributeFormatter;

/**
 * The grouped specification table of the product page (general plan rule 15): brand and code, one group per
 * attribute `spec_group`, the free spec lines, and the warranty.
 */
class SpecTableBuilder
{
    public const DEFAULT_GROUP = 'Основни';

    public const WARRANTY_UNKNOWN = 'Уточнява се';

    /**
     * @return list<array{group: string|null, rows: list<array{label: string|null, value: string}>}>
     */
    public function build(Product $product): array
    {
        $table = [];

        $identity = [];
        if ($product->brand !== null) {
            $identity[] = ['label' => 'Марка', 'value' => $product->brand->name];
        }
        $identity[] = ['label' => 'Продуктов код', 'value' => $product->sku];
        $table[] = ['group' => null, 'rows' => $identity];

        $stored = (array) ($product->attribute_values ?? []);
        $groups = [];

        foreach ($product->category->attributeDefinitions as $attribute) {
            $value = $this->format($attribute, $stored[$attribute->key] ?? null);

            if ($value !== '') {
                $groups[$attribute->spec_group ?: self::DEFAULT_GROUP][] = ['label' => $attribute->label, 'value' => $value];
            }
        }

        foreach ($groups as $name => $rows) {
            $table[] = ['group' => $name, 'rows' => $rows];
        }

        $lines = array_values(array_filter((array) ($product->spec_lines ?? []), fn ($l) => is_string($l) && $l !== ''));
        if ($lines !== []) {
            $table[] = ['group' => null, 'rows' => array_map(fn (string $l) => ['label' => null, 'value' => $l], $lines)];
        }

        $table[] = ['group' => null, 'rows' => [[
            'label' => 'Гаранция / срок',
            'value' => $product->warranty !== null && $product->warranty !== '' ? $product->warranty : self::WARRANTY_UNKNOWN,
        ]]];

        return $table;
    }

    /** A `display` text wins as written; otherwise the scalar is formatted by the attribute's type. */
    private function format(CategoryAttribute $attribute, mixed $stored): string
    {
        if (is_array($stored) && isset($stored['display']) && $stored['display'] !== '') {
            return (string) $stored['display'];
        }

        $value = CategoryAttribute::rawValue($stored);

        if ($value === null || $value === '') {
            return '';
        }

        return AttributeFormatter::label($attribute, is_bool($value) ? ($value ? 'true' : 'false') : (string) $value);
    }
}
