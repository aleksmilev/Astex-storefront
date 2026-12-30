<?php

namespace Database\Factories;

use App\Models\Customer;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;

/**
 * @extends Factory<Customer>
 */
class CustomerFactory extends Factory
{
    /** The default factory password. */
    public const PASSWORD = 'test-parola-123';

    protected static ?string $password;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => static::$password ??= Hash::make(self::PASSWORD),
            'email_verified_at' => now(),
        ];
    }

    public function unverified(): static
    {
        return $this->state(fn () => ['email_verified_at' => null]);
    }

    public function withCompany(): static
    {
        return $this->state(fn () => [
            'company' => fake()->company(),
            'eik' => (string) fake()->numerify('#########'),
            'phone' => '+359 888 123 456',
            'city' => 'София',
            'address' => 'бул. Витоша 1',
        ]);
    }
}
