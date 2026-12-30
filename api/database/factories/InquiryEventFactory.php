<?php

namespace Database\Factories;

use App\Models\Inquiry;
use App\Models\InquiryEvent;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<InquiryEvent>
 */
class InquiryEventFactory extends Factory
{
    public function definition(): array
    {
        return [
            'inquiry_id' => Inquiry::factory(),
            'type' => 'status',
            'from' => 'new',
            'to' => 'processing',
            'by_name' => 'Система',
            'created_at' => now(),
        ];
    }

    public function note(): static
    {
        return $this->state(['type' => 'note', 'from' => null, 'to' => null]);
    }
}
