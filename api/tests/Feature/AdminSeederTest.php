<?php

namespace Tests\Feature;

use App\Models\Admin;
use Database\Seeders\AdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Tests\TestCase;

class AdminSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_creates_the_dev_admin_without_env_and_is_idempotent(): void
    {
        $this->seed(AdminSeeder::class);
        $this->seed(AdminSeeder::class);

        $this->assertSame(1, Admin::count());
        $admin = Admin::first();
        $this->assertSame('admin@test.com', $admin->email);
        $this->assertTrue($admin->is_active);
        $this->assertNotNull($admin->password_changed_at);
        $this->assertTrue(Hash::check('test-admin-123456', $admin->password));
    }

    public function test_does_not_touch_an_existing_admin(): void
    {
        $existing = Admin::factory()->create(['email' => 'ADMIN@test.com', 'name' => 'Keep']);

        $this->seed(AdminSeeder::class);

        $this->assertSame(1, Admin::count());
        $this->assertSame('Keep', $existing->fresh()->name);
    }

    public function test_uses_env_values_when_given(): void
    {
        config(['admin.seed' => ['email' => 'Boss@Shop.bg', 'name' => 'Boss', 'password' => 'a-long-password-1']]);

        $this->seed(AdminSeeder::class);

        $this->assertSame('boss@shop.bg', Admin::first()->email);
    }

    public function test_refuses_in_production_without_env(): void
    {
        app()->detectEnvironment(fn () => 'production');

        $this->expectException(RuntimeException::class);

        try {
            (new AdminSeeder)->run();
        } finally {
            $this->assertSame(0, Admin::count());
        }
    }

    public function test_refuses_a_short_password(): void
    {
        config(['admin.seed' => ['email' => 'a@b.bg', 'name' => 'A', 'password' => 'short']]);

        $this->expectException(RuntimeException::class);

        $this->seed(AdminSeeder::class);
    }
}
