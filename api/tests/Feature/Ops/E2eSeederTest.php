<?php

namespace Tests\Feature\Ops;

use App\Models\Admin;
use Database\Seeders\E2eSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\TestCase;

/** The e2e seeder wipes every table, so only its refusals are tested here (never a real run). */
class E2eSeederTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        putenv('E2E_SEEDING');
        unset($_ENV['E2E_SEEDING'], $_SERVER['E2E_SEEDING']);
        parent::tearDown();
    }

    public function test_refuses_without_the_explicit_flag(): void
    {
        Admin::factory()->create(['email' => 'keep@example.test']);
        config(['app.url' => 'https://astex.localhost']);

        $this->expectException(RuntimeException::class);
        try {
            $this->seed(E2eSeeder::class);
        } finally {
            $this->assertDatabaseHas('admins', ['email' => 'keep@example.test']);
        }
    }

    public function test_refuses_on_a_real_domain_even_with_the_flag(): void
    {
        putenv('E2E_SEEDING=true');
        $_ENV['E2E_SEEDING'] = $_SERVER['E2E_SEEDING'] = 'true';
        Admin::factory()->create(['email' => 'keep@example.test']);
        config(['app.url' => 'https://admin.astex-shop.bg']);

        $this->expectException(RuntimeException::class);
        try {
            $this->seed(E2eSeeder::class);
        } finally {
            $this->assertDatabaseHas('admins', ['email' => 'keep@example.test']);
        }
    }
}
