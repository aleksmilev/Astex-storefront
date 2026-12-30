<?php

namespace Database\Seeders;

use App\Models\Admin;
use App\Models\Customer;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

/**
 * Resets the database to a known state for the Playwright suite (segment 16, rule 22): demo catalog and packs,
 * content defaults, one admin, one verified customer, no orders, inquiries, baskets or subscribers.
 *
 * It WIPES every table, so it has two guards: it only runs when `E2E_SEEDING=true` (set in deploy/local/api.env,
 * never in deploy/api.env.example) and only when APP_URL is a *.localhost address. Prodlike runs with
 * APP_ENV=production, so the environment name alone cannot be the guard.
 */
class E2eSeeder extends Seeder
{
    public const ADMIN_EMAIL = 'e2e-admin@astex.local';

    public const ADMIN_PASSWORD = 'e2e-admin-password-1';

    public const CUSTOMER_EMAIL = 'e2e-customer@astex.local';

    public const CUSTOMER_PASSWORD = 'e2e-customer-password-1';

    public function run(): void
    {
        $host = (string) parse_url((string) config('app.url'), PHP_URL_HOST);
        if (! filter_var(env('E2E_SEEDING'), FILTER_VALIDATE_BOOL) || ! str_ends_with($host, '.localhost') && $host !== 'localhost') {
            throw new RuntimeException('E2eSeeder изтрива всички данни и работи само при E2E_SEEDING=true и APP_URL на .localhost.');
        }

        $tables = collect(Schema::getTableListing(schemaQualified: false))
            ->reject(fn (string $table) => $table === 'migrations')
            ->map(fn (string $table) => '"'.$table.'"')
            ->implode(', ');
        DB::statement("TRUNCATE TABLE {$tables} RESTART IDENTITY CASCADE");
        Cache::flush(); // catalog/content caches, throttles, sessions

        $this->call([
            CatalogSeeder::class,
            PackSeeder::class,
            ContentAssetsSeeder::class,
            InfoPagesSeeder::class,
            HomeLayoutSeeder::class,
        ]);

        Admin::create([
            'name' => 'E2E Админ',
            'email' => self::ADMIN_EMAIL,
            'password' => self::ADMIN_PASSWORD,
            'is_active' => true,
            'password_changed_at' => now(),
        ]);

        $customer = Customer::create([
            'name' => 'E2E Клиент',
            'email' => self::CUSTOMER_EMAIL,
            'password' => self::CUSTOMER_PASSWORD,
        ]);
        $customer->forceFill(['email_verified_at' => now()])->save();
    }
}
