<?php

namespace Database\Factories;

use App\Models\ProductOptionChoice;
use App\Models\ProductOptionGroup;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ProductOptionChoice>
 */
class ProductOptionChoiceFactory extends Factory
{
    public function definition(): array
    {
        return [
            'product_option_group_id' => ProductOptionGroup::factory(),
            'label' => fake()->unique()->words(2, true),
            'extra_cents' => 0,
            'position' => 1,
        ];
    }
}
