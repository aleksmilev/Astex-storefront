<?php

namespace App\Filament\Support;

use App\Models\Category;

/** Converts between a Category and the category form state (the shape CategoryWriter reads). */
final class CategoryFormState
{
    /** @return array<string, mixed> */
    public static function toForm(Category $category): array
    {
        return [
            'name' => $category->name,
            'category_group_id' => $category->category_group_id,
            'kind' => $category->kind->value,
            'page_path' => $category->page_path,
            'description' => $category->description,
            'icon' => $category->icon,
            'image_path' => $category->image_path,
            'image_alt' => $category->image_alt,
            'meta_title' => $category->meta_title,
            'meta_description' => $category->meta_description,
            'attributes' => $category->attributeDefinitions->map(fn ($a) => [
                'id' => $a->id,
                'key' => $a->key,
                'label' => $a->label,
                'type' => $a->type->value,
                'unit' => $a->unit,
                'spec_group' => $a->spec_group,
                'is_filterable' => $a->is_filterable,
            ])->all(),
            'complements' => $category->complements->pluck('id')->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $form
     * @return array<string, mixed>
     */
    public static function toWriter(array $form): array
    {
        $form['attributes'] = array_values($form['attributes'] ?? []);
        $form['complements'] = array_values(array_filter($form['complements'] ?? []));

        // The upload field holds a path string (or null when empty).
        $form['image_path'] = is_string($form['image_path'] ?? null) ? $form['image_path'] : null;

        return $form;
    }
}
