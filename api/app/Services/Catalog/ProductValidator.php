<?php

namespace App\Services\Catalog;

use App\Enums\AttributeType;
use App\Enums\CategoryKind;
use App\Models\Category;
use App\Models\Product;
use App\Services\Catalog\Concerns\ChecksFields;

/**
 * `validateProduct` of demo/cms-core.js, rule 19 of segment 04, in the demo's order and wording. The first
 * failure wins and names the field and the editor tab, so the form can switch to it.
 *
 * `$data` is the normalized form state: cents as integers, text already trimmed (the writer does that), and
 *   name, sku, brand (name), category_id, description, warranty, in_stock, is_archived,
 *   price_cents, discount {on, kind, value, display, starts_on, ends_on},
 *   images [{alt}], options [{label, choices: [{label, extra_cents}]}], spec_lines [string],
 *   attribute_values {key: scalar | {value, display}}.
 */
class ProductValidator
{
    use ChecksFields;

    public const MAX_IMAGES = 12;

    public const MAX_OPTION_GROUPS = 6;

    public const MAX_CHOICES = 10;

    public const MAX_SPECS = 60;

    public function __construct(private readonly SkuService $skus, private readonly AttributeValues $attributeValues) {}

    /** @param  array<string, mixed>  $data */
    public function validate(array $data, ?Product $existing = null): ValidationResult
    {
        return $this->basic($data, $existing)
            ?? $this->images($data)
            ?? $this->prices($data)
            ?? $this->options($data)
            ?? $this->specs($data)
            ?? $this->attributeRules($data)
            ?? ValidationResult::ok();
    }

    /** @param  array<string, mixed>  $d */
    private function basic(array $d, ?Product $existing): ?ValidationResult
    {
        $fail = fn (string $message, string $field) => ValidationResult::fail($message, $field, 'basic');

        if ($m = $this->textError('Име', $d['name'] ?? null, 220)) {
            return $fail($m, 'name');
        }

        if ($m = $this->textError('Код / SKU', $d['sku'] ?? null, 80)) {
            return $fail($m, 'sku');
        }

        if ($this->skus->exists((string) $d['sku'], $existing?->getKey())) {
            return $fail('Този продуктов код вече се използва.', 'sku');
        }

        if ($m = $this->textError('Марка', $d['brand'] ?? null, 60)) {
            return $fail($m, 'brand');
        }

        if (! $this->category($d)) {
            return $fail('Изберете категория.', 'category_id');
        }

        if ($m = $this->textError('Описание', $d['description'] ?? null, 12000)) {
            return $fail($m, 'description');
        }

        if ($m = $this->textError('Гаранция', $d['warranty'] ?? null, 60, false)) {
            return $fail($m, 'warranty');
        }

        return null;
    }

    /** @param  array<string, mixed>  $d */
    private function images(array $d): ?ValidationResult
    {
        $images = array_values($d['images'] ?? []);

        if (count($images) > self::MAX_IMAGES) {
            return ValidationResult::fail('Допустими са най-много 12 изображения.', 'images', 'images');
        }

        foreach ($images as $i => $image) {
            if (mb_strlen((string) ($image['alt'] ?? '')) > 250) {
                return ValidationResult::fail('„Алтернативен текст“ е твърде дълъг.', "images.$i.alt", 'images');
            }
        }

        return null;
    }

    /** @param  array<string, mixed>  $d */
    private function prices(array $d): ?ValidationResult
    {
        $price = $d['price_cents'] ?? null;
        $archived = (bool) ($d['is_archived'] ?? false);
        $inStock = (bool) ($d['in_stock'] ?? true);

        if (! is_int($price) || $price < 0 || ($inStock && $price === 0 && ! $archived)) {
            return ValidationResult::fail('Въведете валидна неотрицателна стойност за „Цена“.', 'price_cents', 'prices');
        }

        $discount = $d['discount'] ?? [];

        if (empty($discount['on'])) {
            return null;
        }

        $fail = fn (string $message, string $field) => ValidationResult::fail($message, $field, 'prices');
        $kind = $this->kind($discount['kind'] ?? null);
        $value = $discount['value'] ?? null;

        if ($kind === null || ! is_int($value) || $value <= 0) {
            return $fail('Въведете валидна стойност за „Намаление“.', 'discount.value');
        }

        if (($kind === 'percent' && $value > 10000) || ($kind === 'amount' && $value > $price)) {
            return $fail('Намалението не може да надвишава редовната цена (100%).', 'discount.value');
        }

        $start = (string) ($discount['starts_on'] ?? '');
        $end = (string) ($discount['ends_on'] ?? '');

        if ($start !== '' && ! $this->isDate($start)) {
            return $fail('Въведете валидна дата за „Начална дата“.', 'discount.starts_on');
        }

        if ($end !== '' && ! $this->isDate($end)) {
            return $fail('Въведете валидна дата за „Крайна дата“.', 'discount.ends_on');
        }

        if ($start !== '' && $end !== '' && $end < $start) {
            return $fail('Крайната дата трябва да е след или равна на началната.', 'discount.ends_on');
        }

        return null;
    }

    /** @param  array<string, mixed>  $d */
    private function options(array $d): ?ValidationResult
    {
        $groups = array_values($d['options'] ?? []);
        $fail = fn (string $message, string $field) => ValidationResult::fail($message, $field, 'options');

        if (count($groups) > self::MAX_OPTION_GROUPS) {
            return $fail('Допустими са най-много 6 групи опции.', 'options');
        }

        foreach ($groups as $i => $group) {
            if ($m = $this->textError('Група', $group['label'] ?? null, 60)) {
                return $fail($m, "options.$i.label");
            }

            $choices = array_values($group['choices'] ?? []);

            if ($choices === []) {
                return $fail('Всяка група опции трябва да има поне един избор.', "options.$i.label");
            }

            if (count($choices) > self::MAX_CHOICES) {
                return $fail('Допустими са най-много 10 избора в група.', "options.$i.label");
            }

            foreach ($choices as $j => $choice) {
                if ($m = $this->textError('Избор', $choice['label'] ?? null, 60)) {
                    return $fail($m, "options.$i.choices.$j.label");
                }

                $extra = $choice['extra_cents'] ?? null;

                if (! is_int($extra) || $extra < 0) {
                    return $fail('Въведете валидна неотрицателна стойност за „Доплащане“.', "options.$i.choices.$j.extra");
                }

                if ($j === 0 && $extra !== 0) {
                    return $fail('Първият избор е по подразбиране и не може да има доплащане.', "options.$i.choices.$j.extra");
                }
            }
        }

        return null;
    }

    /** @param  array<string, mixed>  $d */
    private function specs(array $d): ?ValidationResult
    {
        $specs = array_values($d['spec_lines'] ?? []);

        if (count($specs) > self::MAX_SPECS) {
            return ValidationResult::fail('Допустими са най-много 60 характеристики.', 'spec_lines', 'specs');
        }

        foreach ($specs as $i => $line) {
            if ($m = $this->textError('Характеристика', $line, 400)) {
                return ValidationResult::fail($m, "spec_lines.$i", 'specs');
            }

            if (str_contains((string) $line, ' · ')) {
                return ValidationResult::fail('„Характеристика“ не може да съдържа „ · “.', "spec_lines.$i", 'specs');
            }
        }

        return null;
    }

    /** Rule 19.12 (an addition): a number attribute must be numeric. */
    private function attributeRules(array $d): ?ValidationResult
    {
        $category = $this->category($d);
        $values = $d['attribute_values'] ?? [];

        foreach ($category?->attributeDefinitions ?? [] as $definition) {
            if ($definition->type !== AttributeType::Number || ! array_key_exists($definition->key, $values)) {
                continue;
            }

            $entry = $values[$definition->key];
            $raw = is_array($entry) ? ($entry['value'] ?? null) : $entry;

            if ($raw !== null && trim((string) $raw) !== '' && ! $this->attributeValues->isNumeric($raw)) {
                return ValidationResult::fail("Въведете число за „{$definition->label}“.", "attribute_values.{$definition->key}.value", 'specs');
            }
        }

        return null;
    }

    /** The chosen category when it is a listing category. Archived ones are allowed (an existing product may sit in one). */
    private function category(array $d): ?Category
    {
        $id = $d['category_id'] ?? null;

        if (! is_numeric($id)) {
            return null;
        }

        return Category::query()->with('attributeDefinitions')
            ->whereKey((int) $id)
            ->where('kind', CategoryKind::Listing->value)
            ->first();
    }

    private function kind(mixed $kind): ?string
    {
        $kind = $kind instanceof \BackedEnum ? $kind->value : $kind;

        return in_array($kind, ['percent', 'amount'], true) ? $kind : null;
    }
}
