<?php

namespace Database\Factories;

use App\Enums\CategoryKind;
use App\Models\Category;
use App\Models\CategoryGroup;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Category>
 */
class CategoryFactory extends Factory
{
    public function definition(): array
    {
        $name = fake()->unique()->words(2, true).' '.fake()->unique()->numerify('###');

        return [
            'category_group_id' => CategoryGroup::factory(),
            'name' => $name,
            'slug' => Str::slug($name),
            'kind' => CategoryKind::Listing,
            'position' => fake()->numberBetween(1, 20),
            'is_archived' => false,
        ];
    }

    /** A category that links to a storefront page and holds no products. */
    public function page(string $path = '/info/uslugi-i-poddrazhka'): static
    {
        return $this->state(['kind' => CategoryKind::Page, 'page_path' => $path]);
    }

    public function archived(): static
    {
        return $this->state(['is_archived' => true]);
    }
}
