<?php

namespace Database\Factories;

use App\Enums\AttributeType;
use App\Models\Category;
use App\Models\CategoryAttribute;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CategoryAttribute>
 */
class CategoryAttributeFactory extends Factory
{
    public function definition(): array
    {
        return [
            'category_id' => Category::factory(),
            'key' => 'attr_'.fake()->unique()->numerify('######'),
            'label' => fake()->unique()->words(2, true),
            'type' => AttributeType::Text,
            'spec_group' => 'Основни',
            'is_filterable' => false,
            'position' => fake()->numberBetween(1, 20),
        ];
    }

    public function filterable(): static
    {
        return $this->state(['is_filterable' => true]);
    }

    public function number(?string $unit = null): static
    {
        return $this->state(['type' => AttributeType::Number, 'unit' => $unit]);
    }
}
