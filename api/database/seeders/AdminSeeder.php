<?php

namespace Database\Seeders;

use App\Models\Admin;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * Creates the first admin from env (ADMIN_SEED_EMAIL / _NAME / _PASSWORD).
 * Local and testing fall back to a known dev account; every other environment refuses to run without all three.
 */
class AdminSeeder extends Seeder
{
    public const DEV_EMAIL = 'admin@test.com';

    public const DEV_NAME = 'Администратор';

    public const DEV_PASSWORD = 'test-admin-123456';

    public function run(): void
    {
        $email = trim((string) config('admin.seed.email'));
        $name = trim((string) config('admin.seed.name'));
        $password = (string) config('admin.seed.password');
        $usingDefaults = false;

        if ($email === '' || $name === '' || $password === '') {
            if (! app()->environment('local', 'testing')) {
                throw new RuntimeException('Задайте ADMIN_SEED_EMAIL, ADMIN_SEED_NAME и ADMIN_SEED_PASSWORD, за да създадете първия администратор.');
            }

            [$email, $name, $password] = [self::DEV_EMAIL, self::DEV_NAME, self::DEV_PASSWORD];
            $usingDefaults = true;
        }

        if (mb_strlen($password) < 12) {
            throw new RuntimeException('ADMIN_SEED_PASSWORD трябва да е поне 12 знака.');
        }

        $email = mb_strtolower($email);

        if (Admin::query()->whereRaw('lower(email) = ?', [$email])->exists()) {
            return;
        }

        Admin::create([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'is_active' => true,
            'password_changed_at' => now(),
        ]);

        if ($usingDefaults) {
            $this->command?->info("Dev admin: {$email} / {$password}");
        } else {
            $this->command?->info("Admin created: {$email}");
        }
    }
}
