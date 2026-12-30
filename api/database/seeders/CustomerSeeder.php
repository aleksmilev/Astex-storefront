<?php

namespace Database\Seeders;

use App\Models\Customer;
use Illuminate\Database\Seeder;

/** A verified demo customer for local development only. Never seeded outside the `local` environment. */
class CustomerSeeder extends Seeder
{
    public const DEV_EMAIL = 'demo@astex.local';

    public const DEV_PASSWORD = 'password';

    public function run(): void
    {
        if (! app()->environment('local')) {
            return;
        }

        $customer = Customer::query()->firstOrCreate(
            ['email' => self::DEV_EMAIL],
            ['name' => 'Демо Клиент', 'password' => self::DEV_PASSWORD],
        );
        if ($customer->email_verified_at === null) {
            $customer->forceFill(['email_verified_at' => now()])->save();
        }

        $this->command?->info('Dev customer: '.self::DEV_EMAIL.' / '.self::DEV_PASSWORD);
    }
}
