<?php

namespace Database\Factories;

use App\Enums\DiscountDisplay;
use App\Enums\DiscountKind;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductOptionChoice;
use App\Models\ProductOptionGroup;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    public function definition(): array
    {
        $name = fake()->unique()->words(3, true);
        $sku = 'AX-'.fake()->unique()->numberBetween(2000, 9999);

        return [
            'sku' => $sku,
            'slug' => Str::slug($name.' '.$sku),
            'name' => $name,
            'brand_id' => Brand::factory(),
            'category_id' => Category::factory(),
            'description' => fake()->paragraph(),
            'warranty' => '24 месеца',
            'in_stock' => true,
            'price_cents' => fake()->numberBetween(1000, 200000),
            'spec_lines' => ['Спецификация 1', 'Спецификация 2'],
            'attribute_values' => [],
            'is_archived' => false,
        ];
    }

    public function onRequest(): static
    {
        return $this->state(['in_stock' => false]);
    }

    public function archived(): static
    {
        return $this->state(['is_archived' => true]);
    }

    /** @param  int  $bp  Percent in basis points (1500 = 15 %). */
    public function percentDiscount(int $bp, ?string $from = null, ?string $to = null): static
    {
        return $this->state([
            'discount_kind' => DiscountKind::Percent,
            'discount_value' => $bp,
            'discount_display' => DiscountDisplay::Percent,
            'discount_starts_on' => $from,
            'discount_ends_on' => $to,
        ]);
    }

    public function amountDiscount(int $cents, ?string $from = null, ?string $to = null): static
    {
        return $this->state([
            'discount_kind' => DiscountKind::Amount,
            'discount_value' => $cents,
            'discount_display' => DiscountDisplay::Amount,
            'discount_starts_on' => $from,
            'discount_ends_on' => $to,
        ]);
    }

    /** Two option groups; the first choice of each is free. */
    public function withOptions(): static
    {
        return $this->afterCreating(function (Product $product) {
            foreach ([['Памет (RAM)', [['16 GB', 0], ['32 GB', 7000]]], ['Диск', [['512 GB SSD', 0], ['1 TB SSD', 6000]]]] as $i => [$label, $choices]) {
                $group = ProductOptionGroup::factory()->for($product)->create(['label' => $label, 'position' => $i + 1]);
                foreach ($choices as $j => [$choice, $extra]) {
                    ProductOptionChoice::factory()->for($group, 'group')->create(['label' => $choice, 'extra_cents' => $extra, 'position' => $j + 1]);
                }
            }
        });
    }

    public function withImage(): static
    {
        return $this->afterCreating(fn (Product $product) => ProductImage::factory()->for($product)->create(['position' => 0]));
    }
}
