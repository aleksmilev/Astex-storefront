<?php

namespace Tests\Feature;

use App\Filament\Pages\Auth\Login;
use App\Models\Admin;
use App\Models\AuditLog;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Livewire\Livewire;
use Tests\TestCase;

class AdminLoginTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'test-admin-123456';

    protected function setUp(): void
    {
        parent::setUp();

        Filament::setCurrentPanel('admin');
    }

    private function attempt(string $email, string $password)
    {
        return Livewire::test(Login::class)
            ->set('data.email', $email)
            ->set('data.password', $password)
            ->call('authenticate');
    }

    public function test_valid_login_redirects_sets_last_login_and_audits(): void
    {
        $admin = Admin::factory()->create(['email' => 'boss@x.bg']);

        $this->attempt('  BOSS@x.bg ', self::PASSWORD)->assertHasNoErrors()->assertRedirect('/admin');

        $this->assertAuthenticatedAs($admin, 'admin');
        $this->assertNotNull($admin->fresh()->last_login_at);
        $this->assertSame(0, session('admin_pwd_at') - $admin->password_changed_at->timestamp);
        $log = AuditLog::sole();
        $this->assertSame(['login', 'admin', (string) $admin->id, 'Вход'], [$log->action, $log->entity_type, $log->entity_id, $log->summary]);
    }

    public function test_empty_fields_give_the_demo_message(): void
    {
        $this->attempt('', '')->assertHasErrors(['data.email' => 'Попълнете имейл и парола.']);
        $this->attempt('a@x.bg', '')->assertHasErrors(['data.email' => 'Попълнете имейл и парола.']);
    }

    public function test_every_failure_shows_the_same_message(): void
    {
        Admin::factory()->create(['email' => 'ok@x.bg']);
        Admin::factory()->inactive()->create(['email' => 'off@x.bg']);

        foreach ([['ok@x.bg', 'wrong-password-1'], ['nobody@x.bg', self::PASSWORD], ['off@x.bg', self::PASSWORD]] as [$email, $password]) {
            $this->attempt($email, $password)->assertHasErrors(['data.email' => 'Невалиден имейл или парола.']);
        }

        $this->assertGuest('admin');
        $this->assertSame(0, AuditLog::count());
    }

    public function test_sixth_attempt_is_throttled_even_with_the_right_password_until_15_minutes_pass(): void
    {
        $admin = Admin::factory()->create(['email' => 'ok@x.bg']);

        for ($i = 0; $i < 5; $i++) {
            $this->attempt('ok@x.bg', 'wrong-password-1')->assertHasErrors(['data.email' => 'Невалиден имейл или парола.']);
        }

        $this->attempt('ok@x.bg', self::PASSWORD)->assertHasErrors(['data.email' => 'Твърде много неуспешни опити. Опитайте отново след 15 минути.']);
        $this->assertGuest('admin');

        $this->travel(16)->minutes();

        $this->attempt('ok@x.bg', self::PASSWORD)->assertHasNoErrors();
        $this->assertAuthenticatedAs($admin, 'admin');
    }

    public function test_successful_login_clears_the_email_counter(): void
    {
        Admin::factory()->create(['email' => 'ok@x.bg']);

        for ($i = 0; $i < 4; $i++) {
            $this->attempt('ok@x.bg', 'wrong-password-1');
        }
        $this->attempt('ok@x.bg', self::PASSWORD)->assertHasNoErrors();
        Auth::guard('admin')->logout();

        for ($i = 0; $i < 4; $i++) {
            $this->attempt('ok@x.bg', 'wrong-password-1')->assertHasErrors(['data.email' => 'Невалиден имейл или парола.']);
        }
    }

    public function test_per_ip_limit_blocks_spraying_across_emails(): void
    {
        for ($i = 0; $i < 20; $i++) {
            $this->attempt("user{$i}@x.bg", 'wrong-password-1');
        }

        $this->attempt('other@x.bg', 'wrong-password-1')->assertHasErrors(['data.email' => 'Твърде много неуспешни опити. Опитайте отново след 15 минути.']);
    }

    public function test_logout_writes_the_audit_entry(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');

        Auth::guard('admin')->logout();

        $log = AuditLog::sole();
        $this->assertSame(['logout', 'Изход', $admin->id], [$log->action, $log->summary, $log->admin_id]);
    }

    public function test_page_has_the_demo_texts_reveal_toggle_and_storefront_link(): void
    {
        $this->get('/admin/login')
            ->assertOk()
            ->assertSee('Административен вход')
            ->assertSee('Вход')
            ->assertSee('Покажи паролата')
            ->assertSee('Към потребителския сайт')
            ->assertSee(config('app.frontend_url'))
            ->assertDontSee('Запомни ме');
    }
}
