<?php

namespace Database\Factories;

use App\Enums\BasketKind;
use App\Models\Basket;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Basket>
 */
class BasketFactory extends Factory
{
    public function definition(): array
    {
        return [
            'owner_token' => (string) Str::uuid(),
            'customer_id' => null,
            'kind' => BasketKind::Cart,
            'last_activity_at' => now(),
        ];
    }

    public function kind(BasketKind $kind): static
    {
        return $this->state(['kind' => $kind]);
    }

    public function forGuest(string $token): static
    {
        return $this->state(['owner_token' => $token, 'customer_id' => null]);
    }

    public function forCustomer(int $customerId): static
    {
        return $this->state(['owner_token' => null, 'customer_id' => $customerId]);
    }

    public function idleFor(int $days): static
    {
        return $this->state(['last_activity_at' => now()->subDays($days)]);
    }
}
