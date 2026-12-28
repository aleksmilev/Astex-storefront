<?php

namespace App\Services\Catalog;

use App\Enums\AttributeType;
use App\Enums\CategoryKind;
use App\Models\Category;
use App\Models\CategoryGroup;
use App\Services\Catalog\Concerns\ChecksFields;

/**
 * `validateCategory` of demo/cms-core.js plus the additions of segment 04 rule 27 (page address, SEO fields,
 * attributes, complements).
 *
 * `$data`: name, category_group_id, kind, page_path, description, icon, meta_title, meta_description,
 * attributes [{id?, key?, label, type, unit, spec_group, is_filterable}], complements [category ids].
 */
class CategoryValidator
{
    use ChecksFields;

    public const MAX_COMPLEMENTS = 5;

    /** @param  array<string, mixed>  $data */
    public function validate(array $data, ?Category $existing = null): ValidationResult
    {
        $name = trim((string) ($data['name'] ?? ''));

        if ($name === '') {
            return ValidationResult::fail('Попълнете „Име на категорията“.', 'name');
        }

        if (mb_strlen($name) > 100) {
            return ValidationResult::fail('„Име на категорията“ е твърде дълго.', 'name');
        }

        if (preg_match('/[<>]/', $name)) {
            return ValidationResult::fail('Името не може да съдържа „<“ или „>“.', 'name');
        }

        $taken = Category::query()
            ->whereRaw('lower(name) = ?', [mb_strtolower($name)])
            ->when($existing, fn ($q) => $q->whereKeyNot($existing->getKey()))
            ->exists();

        if ($taken) {
            return ValidationResult::fail('Изберете уникално име на категорията.', 'name');
        }

        if (! is_numeric($data['category_group_id'] ?? null) || ! CategoryGroup::query()->whereKey((int) $data['category_group_id'])->exists()) {
            return ValidationResult::fail('Изберете група в менюто.', 'category_group_id');
        }

        $kind = CategoryKind::tryFrom((string) ($data['kind'] instanceof CategoryKind ? $data['kind']->value : ($data['kind'] ?? '')));

        if ($kind === null) {
            return ValidationResult::fail('Изберете вид на категорията.', 'kind');
        }

        if ($kind === CategoryKind::Page) {
            $path = trim((string) ($data['page_path'] ?? ''));

            if ($path === '') {
                return ValidationResult::fail('Попълнете „Адрес на страницата“.', 'page_path');
            }

            if (! str_starts_with($path, '/')) {
                return ValidationResult::fail('„Адрес на страницата“ трябва да започва с „/“.', 'page_path');
            }
        }

        foreach ([
            ['description', 'Описание', 1200],
            ['meta_title', 'SEO заглавие', 160],
            ['meta_description', 'SEO описание', 300],
        ] as [$field, $label, $max]) {
            if ($m = $this->textError($label, $data[$field] ?? null, $max, false)) {
                return ValidationResult::fail($m, $field);
            }
        }

        if ($kind === CategoryKind::Listing) {
            return $this->attributes($data['attributes'] ?? [], $existing) ?? $this->complements($data['complements'] ?? [], $existing) ?? ValidationResult::ok();
        }

        return ValidationResult::ok();
    }

    /** @param  list<array<string, mixed>>  $attributes */
    private function attributes(array $attributes, ?Category $existing): ?ValidationResult
    {
        $keys = [];
        $storedKeys = $existing ? $existing->attributeDefinitions()->pluck('key', 'id')->all() : [];

        foreach (array_values($attributes) as $i => $attribute) {
            $field = "attributes.$i";

            if ($m = $this->textError('Име', $attribute['label'] ?? null, 60)) {
                return ValidationResult::fail($m, "$field.label");
            }

            $stored = isset($attribute['id']) ? ($storedKeys[$attribute['id']] ?? null) : null;
            $key = $stored ?? trim((string) ($attribute['key'] ?? ''));

            if ($stored === null) {
                if ($m = $this->textError('Ключ', $key, 40)) {
                    return ValidationResult::fail($m, "$field.key");
                }

                if (! preg_match('/^[a-z0-9]+(_[a-z0-9]+)*$/', $key)) {
                    return ValidationResult::fail('„Ключ“ трябва да съдържа само малки латински букви, цифри и „_“.', "$field.key");
                }
            }

            if (isset($keys[$key])) {
                return ValidationResult::fail('Ключът на атрибута трябва да е уникален в категорията.', "$field.key");
            }
            $keys[$key] = true;

            $type = $attribute['type'] ?? null;
            if (AttributeType::tryFrom((string) ($type instanceof AttributeType ? $type->value : $type)) === null) {
                return ValidationResult::fail('Изберете тип на атрибута.', "$field.type");
            }

            if ($m = $this->textError('Мерна единица', $attribute['unit'] ?? null, 20, false)) {
                return ValidationResult::fail($m, "$field.unit");
            }

            if ($m = $this->textError('Група в спецификацията', $attribute['spec_group'] ?? null, 60, false)) {
                return ValidationResult::fail($m, "$field.spec_group");
            }
        }

        return null;
    }

    /** @param  list<int|string>  $ids */
    private function complements(array $ids, ?Category $existing): ?ValidationResult
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));

        if (count($ids) > self::MAX_COMPLEMENTS) {
            return ValidationResult::fail('Допустими са най-много 5 допълнения.', 'complements');
        }

        $valid = Category::query()->active()->listing()->whereIn('id', $ids)
            ->when($existing, fn ($q) => $q->whereKeyNot($existing->getKey()))
            ->count();

        return $valid === count($ids) ? null : ValidationResult::fail('Изберете валидни допълнения.', 'complements');
    }
}
