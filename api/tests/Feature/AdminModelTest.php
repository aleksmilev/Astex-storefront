<?php

namespace Tests\Feature;

use App\Models\Admin;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_email_is_trimmed_and_lowercased(): void
    {
        $admin = Admin::factory()->create(['email' => '  Boss@Example.BG ']);

        $this->assertSame('boss@example.bg', $admin->fresh()->email);
    }

    public function test_email_is_unique_case_insensitively_in_the_database(): void
    {
        Admin::factory()->create(['email' => 'a@x.bg']);

        $this->expectException(QueryException::class);

        // Bypass the model mutator to hit the functional unique index.
        Admin::query()->toBase()->insert([
            'name' => 'Dup', 'email' => 'A@x.bg', 'password' => 'x',
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    public function test_casts_and_active_scope(): void
    {
        $active = Admin::factory()->create();
        Admin::factory()->inactive()->create();

        $this->assertTrue($active->is_active);
        $this->assertNotSame('test-admin-123456', $active->password);
        $this->assertSame([$active->id], Admin::active()->pluck('id')->all());
    }

    public function test_admin_guard_uses_the_admins_provider(): void
    {
        $admin = Admin::factory()->create();

        $this->actingAs($admin, 'admin');

        $this->assertSame($admin->id, auth('admin')->id());
    }
}
