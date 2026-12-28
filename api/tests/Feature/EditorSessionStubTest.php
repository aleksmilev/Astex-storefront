<?php

namespace Tests\Feature;

use App\Models\Admin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EditorSessionStubTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_gets_null(): void
    {
        $this->getJson('/api/editor/session')->assertOk()->assertExactJson(['admin' => null]);
    }

    public function test_logged_in_admin_gets_the_name_only(): void
    {
        $this->actingAs(Admin::factory()->create(['name' => 'Мария', 'email' => 'm@astex.bg']), 'admin');

        $this->getJson('/api/editor/session')->assertOk()->assertExactJson(['admin' => ['name' => 'Мария']]);
    }

    public function test_a_customer_style_guest_session_does_not_count_as_admin(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');
        auth('admin')->logout();

        $this->getJson('/api/editor/session')->assertExactJson(['admin' => null]);
    }

    public function test_an_expired_admin_session_gets_401(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');

        $this->withSession(['admin_login_at' => now()->subHours(13)->timestamp, 'admin_last_seen_at' => now()->timestamp, 'admin_pwd_at' => $admin->password_changed_at->timestamp])
            ->getJson('/api/editor/session')
            ->assertStatus(401);
    }
}
