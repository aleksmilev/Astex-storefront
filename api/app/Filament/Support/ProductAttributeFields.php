<?php

namespace App\Filament\Support;

use App\Enums\AttributeType;
use App\Models\CategoryAttribute;
use App\Models\Product;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\Fieldset;
use Filament\Schemas\Components\Grid;
use Illuminate\Support\Collection;

/**
 * The "Атрибути на категорията" inputs of the product editor, built from the selected category's definitions
 * (segment 04, rule 18). State lives under `attribute_values.{key}.value` and `.display`.
 */
final class ProductAttributeFields
{
    /** @return Collection<int, CategoryAttribute> */
    public static function definitions(int $categoryId): Collection
    {
        return $categoryId > 0
            ? CategoryAttribute::query()->where('category_id', $categoryId)->orderBy('position')->orderBy('id')->get()
            : collect();
    }

    /** @return list<Component> Fieldsets per spec group, in position order of their first attribute. */
    public static function for(int $categoryId): array
    {
        return self::definitions($categoryId)
            ->groupBy(fn (CategoryAttribute $a) => $a->spec_group ?: 'Други')
            ->map(fn (Collection $group, string $name) => Fieldset::make($name)->columns(1)->schema(
                $group->map(fn (CategoryAttribute $a) => self::row($a, $categoryId))->all(),
            ))
            ->values()
            ->all();
    }

    /**
     * Keys in the current attribute state that have a value but are not defined by the category.
     *
     * @param  array<string, mixed>  $state
     * @return list<string>
     */
    public static function filledKeysOutside(int $categoryId, array $state): array
    {
        $defined = self::definitions($categoryId)->pluck('key')->all();

        return collect($state)
            ->filter(fn ($entry, $key) => ! in_array($key, $defined, true) && filled(is_array($entry) ? ($entry['value'] ?? null) : $entry))
            ->keys()->map(fn ($k) => (string) $k)->all();
    }

    private static function row(CategoryAttribute $attribute, int $categoryId): Grid
    {
        return Grid::make(2)->schema([
            self::valueField($attribute, $categoryId),
            TextInput::make("attribute_values.{$attribute->key}.display")->label('Текст за показване'),
        ]);
    }

    private static function valueField(CategoryAttribute $attribute, int $categoryId): Component
    {
        $name = "attribute_values.{$attribute->key}.value";

        return match ($attribute->type) {
            AttributeType::Boolean => Select::make($name)->label($attribute->label)
                ->options(['1' => 'Да', '0' => 'Не'])->placeholder('')->native(false),
            AttributeType::Number => TextInput::make($name)->label($attribute->label)
                ->inputMode('decimal')->suffix($attribute->unit),
            AttributeType::Enum => TextInput::make($name)->label($attribute->label)
                ->datalist(fn (): array => self::existingValues($categoryId, $attribute->key)),
            AttributeType::Text => TextInput::make($name)->label($attribute->label),
        };
    }

    /** @return list<string> Distinct values already used by products of the category, for the datalist. */
    private static function existingValues(int $categoryId, string $key): array
    {
        return Product::query()->where('category_id', $categoryId)->pluck('attribute_values')
            ->map(fn (array $values) => $values[$key] ?? null)
            ->map(fn ($v) => is_array($v) ? ($v['value'] ?? null) : $v)
            ->filter(fn ($v) => $v !== null && $v !== '' && ! is_bool($v))
            ->map(fn ($v) => (string) $v)->unique()->sort()->values()->all();
    }
}
