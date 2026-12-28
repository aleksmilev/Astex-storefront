<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ProductImage>
 */
class ProductImageFactory extends Factory
{
    public function definition(): array
    {
        $hash = fake()->unique()->regexify('[a-f0-9]{12}');

        return [
            'product_id' => Product::factory(),
            'path' => "products/1/{$hash}.jpg",
            'variants' => [
                'thumb' => "products/1/{$hash}-thumb.webp",
                'card' => "products/1/{$hash}-card.webp",
                'full' => "products/1/{$hash}-full.webp",
            ],
            'alt' => fake()->sentence(3),
            'width' => 1200,
            'height' => 800,
            'position' => 0,
        ];
    }
}
