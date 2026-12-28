<?php

namespace Database\Factories;

use App\Models\Pack;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Pack>
 */
class PackFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => 'Офис пакет '.fake()->unique()->word(),
            'title' => fake()->unique()->word(),
            'seats' => '5 работни места',
            'items' => ['5 × лаптоп', '1 × рутер', '1 × UPS'],
            'note' => 'Цена според избраната конфигурация',
            'cta_label' => 'Поискай оферта за пакета',
            'is_hidden' => false,
            'position' => fake()->numberBetween(1, 20),
        ];
    }

    public function hidden(): static
    {
        return $this->state(['is_hidden' => true]);
    }
}
