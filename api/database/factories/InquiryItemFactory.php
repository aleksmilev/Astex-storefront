<?php

namespace Database\Factories;

use App\Models\Inquiry;
use App\Models\InquiryItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<InquiryItem>
 */
class InquiryItemFactory extends Factory
{
    public function definition(): array
    {
        return [
            'inquiry_id' => Inquiry::factory(),
            'item_type' => 'product',
            'name' => fake()->words(3, true),
            'sku' => 'AX-'.fake()->unique()->numberBetween(2000, 9999),
            'config' => null,
            'options' => [],
            'qty' => 1,
            'unit_base_cents' => 68900,
            'position' => 0,
        ];
    }

    /** A pack line: no SKU and no price ("по оферта"). */
    public function pack(?string $name = 'Старт'): static
    {
        return $this->state([
            'item_type' => 'pack',
            'name' => $name,
            'sku' => null,
            'unit_base_cents' => null,
        ]);
    }
}
