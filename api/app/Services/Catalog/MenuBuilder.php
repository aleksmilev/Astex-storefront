<?php

namespace App\Services\Catalog;

use App\Enums\CategoryKind;
use App\Models\Category;
use App\Models\CategoryGroup;
use App\Models\Product;

/** The mega menu / home aside data: groups with their non-archived categories, in admin order. */
class MenuBuilder
{
    /**
     * @return array{groups: list<array<string, mixed>>, categories: list<array<string, mixed>>}
     */
    public function build(): array
    {
        $counts = Product::query()->visible()
            ->selectRaw('products.category_id, count(*) as aggregate')
            ->groupBy('products.category_id')
            ->pluck('aggregate', 'category_id');

        $categories = Category::query()->active()->ordered()->get();

        $flat = [];
        $groups = [];

        foreach ($categories as $category) {
            $item = [
                'name' => $category->name,
                'slug' => $category->slug,
                'kind' => $category->kind->value,
                'icon' => $category->icon,
                'path' => $category->link(),
                'product_count' => $category->kind === CategoryKind::Listing ? (int) ($counts[$category->id] ?? 0) : 0,
            ];

            $flat[] = $item;
            $groups[$category->category_group_id] ??= ['id' => $category->category_group_id, 'name' => null, 'categories' => []];
            $groups[$category->category_group_id]['categories'][] = $item;
        }

        $names = CategoryGroup::query()->whereIn('id', array_keys($groups))->pluck('name', 'id');

        $ordered = [];
        foreach ($groups as $id => $group) {
            $group['name'] = $names[$id];
            $ordered[] = $group;
        }

        return ['groups' => $ordered, 'categories' => $flat];
    }
}
