<?php

namespace Tests\Feature;

use App\Filament\Pages\MyAccount;
use App\Http\Middleware\EnsureAdminSessionFresh;
use App\Models\Admin;
use App\Models\AuditLog;
use Carbon\CarbonImmutable;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Session\ArraySessionHandler;
use Illuminate\Session\Store;
use Illuminate\Support\Facades\Hash;
use Livewire\Livewire;
use Tests\TestCase;

class MyAccountTest extends TestCase
{
    use RefreshDatabase;

    private const CURRENT = 'test-admin-123456';

    private Admin $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = Admin::factory()->create(['name' => 'Мария Петрова', 'email' => 'maria@astex.bg']);
        $this->actingAs($this->admin, 'admin');
        Filament::setCurrentPanel('admin');
    }

    private function submit(string $current, string $new, string $repeat)
    {
        return Livewire::test(MyAccount::class)
            ->set('data.current_password', $current)
            ->set('data.password', $new)
            ->set('data.password_confirmation', $repeat)
            ->call('changePassword');
    }

    public function test_page_shows_name_email_last_login_and_logout(): void
    {
        $this->withSession(['admin_previous_login_at' => CarbonImmutable::parse('2026-06-30 21:30:00', 'UTC')->timestamp])
            ->get('/admin/my-account')
            ->assertOk()
            ->assertSee('Мария Петрова')
            ->assertSee('maria@astex.bg')
            ->assertSee('Последен вход: 01.07.26, 00:30 (Европа/София)', false)
            ->assertSee('Изход')
            ->assertSee('Смяна на паролата')
            ->assertSee('Поне 12 знака.');
    }

    public function test_last_login_without_a_previous_one_shows_a_dash(): void
    {
        $this->get('/admin/my-account')->assertSee('Последен вход: —', false);
    }

    public function test_each_validation_branch_gives_its_exact_message_in_order(): void
    {
        $this->submit('', 'x', 'y')->assertHasErrors(['data.current_password' => 'Попълнете всички полета.']);
        $this->submit(self::CURRENT, '', '')->assertHasErrors(['data.current_password' => 'Попълнете всички полета.']);

        // wrong current password is reported before the mismatch / length problems
        $this->submit('wrong-current-1', 'a', 'b')->assertHasErrors(['data.current_password' => 'Текущата парола е грешна.']);
        $this->submit(self::CURRENT, 'long-enough-pass-1', 'another-long-pass-2')->assertHasErrors(['data.password_confirmation' => 'Паролите не съвпадат.']);
        $this->submit(self::CURRENT, 'short', 'short')->assertHasErrors(['data.password' => 'Паролата трябва да е поне 12 знака.']);
        $this->submit(self::CURRENT, str_repeat('a', 201), str_repeat('a', 201))->assertHasErrors(['data.password' => 'Паролата трябва да е поне 12 знака.']);
        $this->submit(self::CURRENT, 'MARIA@astex.bg', 'MARIA@astex.bg')->assertHasErrors(['data.password' => 'Паролата не може да съвпада с имейла.']);

        $this->assertTrue(Hash::check(self::CURRENT, $this->admin->fresh()->password));
        $this->assertSame(0, AuditLog::count());
    }

    public function test_exactly_12_characters_is_accepted(): void
    {
        $this->submit(self::CURRENT, '123456789012', '123456789012')->assertHasNoErrors();
    }

    public function test_wrong_current_password_is_throttled_after_five_tries(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->submit('wrong-current-1', 'new-password-123', 'new-password-123')->assertHasErrors(['data.current_password' => 'Текущата парола е грешна.']);
        }

        $this->submit(self::CURRENT, 'new-password-123', 'new-password-123')
            ->assertHasErrors(['data.current_password' => 'Твърде много неуспешни опити. Опитайте отново след 15 минути.']);
    }

    public function test_success_changes_the_password_keeps_this_session_and_audits(): void
    {
        $this->travel(1)->hours();

        $this->submit(self::CURRENT, 'brand-new-password-1', 'brand-new-password-1')
            ->assertHasNoErrors()
            ->assertNotified('Паролата е сменена.')
            ->assertSet('data.password', null);

        $admin = $this->admin->fresh();
        $this->assertTrue(Hash::check('brand-new-password-1', $admin->password));
        $this->assertTrue($admin->password_changed_at->isSameSecond(now()));
        $this->assertSame($admin->password_changed_at->timestamp, session('admin_pwd_at'));

        $log = AuditLog::sole();
        $this->assertSame(['password', 'admin', (string) $admin->id, 'Сменена парола'], [$log->action, $log->entity_type, $log->entity_id, $log->summary]);

        // this session: still fresh
        $this->assertSame('ok', $this->throughMiddleware($this->sessionStamped(session('admin_pwd_at')))->getContent());
    }

    public function test_another_session_with_the_old_stamp_is_logged_out_after_a_change(): void
    {
        $oldStamp = $this->admin->password_changed_at->timestamp;
        $this->travel(1)->hours();

        $this->submit(self::CURRENT, 'brand-new-password-1', 'brand-new-password-1')->assertHasNoErrors();

        $response = $this->throughMiddleware($this->sessionStamped($oldStamp));

        $this->assertSame(302, $response->getStatusCode());
        $this->assertGuest('admin');
    }

    private function sessionStamped(int $passwordStamp): Store
    {
        $session = new Store('other-device', new ArraySessionHandler(120));
        $session->start();
        $session->put(['admin_login_at' => now()->timestamp, 'admin_last_seen_at' => now()->timestamp, 'admin_pwd_at' => $passwordStamp]);

        return $session;
    }

    private function throughMiddleware(Store $session)
    {
        $request = Request::create('/admin');
        $request->setLaravelSession($session);
        $this->app->instance('request', $request);

        return (new EnsureAdminSessionFresh)->handle($request, fn () => response('ok'));
    }
}
