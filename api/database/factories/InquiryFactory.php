<?php

namespace Database\Factories;

use App\Enums\ContactSubject;
use App\Enums\InquiryKind;
use App\Enums\InquiryStatus;
use App\Enums\SiteType;
use App\Models\Inquiry;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Defaults to a new contact-less quote; use the kind states. `withInitialEvent()` adds the "Система" event
 * the service writes on creation.
 *
 * @extends Factory<Inquiry>
 */
class InquiryFactory extends Factory
{
    public function definition(): array
    {
        return [
            'number' => 'RQ-'.fake()->unique()->numberBetween(1000000, 9999999),
            'kind' => InquiryKind::Quote,
            'status' => InquiryStatus::New,
            'name' => fake()->name(),
            'company' => fake()->optional()->company(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => '+359 88 123 4567',
            'message' => null,
        ];
    }

    public function quote(): static
    {
        return $this->state(['kind' => InquiryKind::Quote]);
    }

    public function website(?SiteType $type = null): static
    {
        return $this->state([
            'kind' => InquiryKind::Website,
            'site_type' => $type ?? SiteType::Site,
            'phone' => null,
            'message' => 'Търсим фирмен сайт с описание на услугите и форма за запитване.',
        ]);
    }

    public function question(?Product $product = null): static
    {
        return $this->state(fn () => [
            'kind' => InquiryKind::Question,
            'product_id' => ($product ?? Product::factory()->create())->id,
            'phone' => null,
            'message' => 'Има ли го в наличност и каква е гаранцията?',
        ]);
    }

    public function contact(?ContactSubject $subject = null): static
    {
        return $this->state([
            'kind' => InquiryKind::Contact,
            'subject' => $subject ?? ContactSubject::Products,
            'phone' => null,
            'message' => 'Здравейте, интересуваме се от оферта за оборудване на офис.',
        ]);
    }

    public function status(InquiryStatus $status): static
    {
        return $this->state(['status' => $status]);
    }

    public function withInitialEvent(): static
    {
        return $this->afterCreating(function (Inquiry $inquiry) {
            $inquiry->events()->create([
                'type' => 'status',
                'from' => '',
                'to' => 'new',
                'by_name' => 'Система',
                'created_at' => $inquiry->created_at,
            ]);
        });
    }
}
