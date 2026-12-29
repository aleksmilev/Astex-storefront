<?php

namespace Database\Factories;

use App\Enums\NewsletterStatus;
use App\Models\NewsletterSubscriber;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<NewsletterSubscriber>
 */
class NewsletterSubscriberFactory extends Factory
{
    public function definition(): array
    {
        return [
            'email' => fake()->unique()->safeEmail(),
            'status' => NewsletterStatus::Pending,
            'token' => Str::random(40),
            'consent_text' => 'С абонамента приемате политиката за поверителност.',
            'ip' => '127.0.0.1',
            'confirmation_sent_at' => now(),
        ];
    }

    public function confirmed(): static
    {
        return $this->state(['status' => NewsletterStatus::Confirmed, 'confirmed_at' => now()]);
    }

    public function unsubscribed(): static
    {
        return $this->state(['status' => NewsletterStatus::Unsubscribed, 'unsubscribed_at' => now()]);
    }
}
