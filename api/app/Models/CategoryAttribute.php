<?php

namespace App\Models;

use App\Enums\AttributeType;
use Database\Factories\CategoryAttributeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A structured attribute defined per category (replaces the demo's substring facets). */
#[Fillable(['category_id', 'key', 'label', 'type', 'unit', 'spec_group', 'is_filterable', 'position'])]
class CategoryAttribute extends Model
{
    /** @use HasFactory<CategoryAttributeFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'type' => AttributeType::class,
            'is_filterable' => 'boolean',
        ];
    }

    /** @return BelongsTo<Category, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * The scalar behind a stored value. A value is a scalar or `{value, display}`; `value` drives filters.
     */
    public static function rawValue(mixed $stored): mixed
    {
        return is_array($stored) ? ($stored['value'] ?? null) : $stored;
    }

    /**
     * Text for the spec table. An object with `display` wins as written; otherwise the scalar is formatted
     * (booleans "Да"/"Не", numbers with their unit).
     */
    public function formatValue(mixed $stored): string
    {
        if (is_array($stored) && isset($stored['display']) && $stored['display'] !== '') {
            return (string) $stored['display'];
        }

        $value = self::rawValue($stored);

        if ($value === null || $value === '') {
            return '';
        }

        if (is_bool($value)) {
            return $value ? 'Да' : 'Не';
        }

        if (is_float($value) && floor($value) === $value) {
            $value = (int) $value;
        }

        $text = (string) $value;

        return ($this->unit !== null && $this->unit !== '' && $this->type === AttributeType::Number)
            ? $text.' '.$this->unit
            : $text;
    }
}
