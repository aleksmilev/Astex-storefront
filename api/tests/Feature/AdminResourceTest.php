<?php

namespace Tests\Feature;

use App\Filament\Resources\AdminResource\Pages\CreateAdmin;
use App\Filament\Resources\AdminResource\Pages\EditAdmin;
use App\Filament\Resources\AdminResource\Pages\ListAdmins;
use App\Http\Middleware\EnsureAdminSessionFresh;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Services\Admins\AdminManager;
use App\Services\Admins\AdminRuleException;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Session\ArraySessionHandler;
use Illuminate\Session\Store;
use Illuminate\Support\Facades\Hash;
use Livewire\Livewire;
use Tests\TestCase;

class AdminResourceTest extends TestCase
{
    use RefreshDatabase;

    private Admin $me;

    protected function setUp(): void
    {
        parent::setUp();

        $this->me = Admin::factory()->create(['name' => 'Аз', 'email' => 'me@astex.bg']);
        $this->actingAs($this->me, 'admin');
        Filament::setCurrentPanel('admin');
    }

    private function create(array $data)
    {
        return Livewire::test(CreateAdmin::class)->fillForm($data)->call('create');
    }

    public function test_list_shows_name_email_status_and_last_login(): void
    {
        $other = Admin::factory()->inactive()->create(['name' => 'Борис', 'last_login_at' => '2026-06-30 21:30:00']);

        Livewire::test(ListAdmins::class)
            ->assertCanSeeTableRecords([$this->me, $other], inOrder: true) // sorted by name: Аз, Борис
            ->assertSee('Активен')->assertSee('Деактивиран')
            ->assertSee('01.07.26, 00:30')
            ->searchTable('Борис')->assertCanSeeTableRecords([$other])->assertCanNotSeeTableRecords([$this->me]);
    }

    public function test_create_stores_the_admin_and_audits(): void
    {
        $this->create(['name' => 'Нов Админ', 'email' => 'New@Astex.bg', 'password' => 'a-good-password-1', 'password_confirmation' => 'a-good-password-1'])
            ->assertHasNoFormErrors()->assertRedirect('/admin/admins');

        $admin = Admin::where('email', 'new@astex.bg')->firstOrFail();
        $this->assertTrue(Hash::check('a-good-password-1', $admin->password));
        $this->assertTrue($admin->is_active);
        $this->assertNotNull($admin->password_changed_at);

        $log = AuditLog::sole();
        $this->assertSame(['create', 'admin_user', (string) $admin->id, 'Нов администратор: new@astex.bg', $this->me->id], [$log->action, $log->entity_type, $log->entity_id, $log->summary, $log->admin_id]);
    }

    public function test_create_validation(): void
    {
        $base = ['name' => 'X', 'email' => 'x@astex.bg', 'password' => 'a-good-password-1', 'password_confirmation' => 'a-good-password-1'];

        $this->create([...$base, 'name' => ''])->assertHasFormErrors(['name' => 'required']);
        $this->create([...$base, 'name' => str_repeat('a', 121)])->assertHasFormErrors(['name']);
        $this->create([...$base, 'email' => 'not-an-email'])->assertHasFormErrors(['email']);
        $this->create([...$base, 'email' => 'ME@astex.bg'])->assertHasFormErrors(['email' => 'Този имейл вече се използва.']);
        $this->create([...$base, 'password' => 'short', 'password_confirmation' => 'short'])->assertHasFormErrors(['password' => 'Паролата трябва да е поне 12 знака.']);
        $this->create([...$base, 'email' => 'same@astex.bg', 'password' => 'SAME@astex.bg', 'password_confirmation' => 'SAME@astex.bg'])->assertHasFormErrors(['password' => 'Паролата не може да съвпада с имейла.']);
        $this->create([...$base, 'password_confirmation' => 'different-password-2'])->assertHasFormErrors(['password_confirmation' => 'Паролите не съвпадат.']);

        $this->assertSame(1, Admin::count());
        $this->assertSame(0, AuditLog::count());
    }

    public function test_edit_changes_name_and_email_and_writes_changes(): void
    {
        $other = Admin::factory()->create(['name' => 'Стар', 'email' => 'old@astex.bg']);

        Livewire::test(EditAdmin::class, ['record' => $other->getKey()])
            ->fillForm(['name' => 'Нов', 'email' => 'fresh@astex.bg'])
            ->call('save')->assertHasNoFormErrors();

        $this->assertSame(['Нов', 'fresh@astex.bg'], [$other->fresh()->name, $other->fresh()->email]);
        $log = AuditLog::sole();
        $this->assertSame(['update', 'Редактиран администратор: fresh@astex.bg'], [$log->action, $log->summary]);
        $this->assertEquals(['name' => ['from' => 'Стар', 'to' => 'Нов'], 'email' => ['from' => 'old@astex.bg', 'to' => 'fresh@astex.bg']], $log->changes);
    }

    public function test_edit_without_changes_writes_no_audit_and_keeps_own_email_valid(): void
    {
        Livewire::test(EditAdmin::class, ['record' => $this->me->getKey()])
            ->fillForm(['email' => 'ME@astex.bg']) // same address, other case: not a duplicate of itself
            ->call('save')->assertHasNoFormErrors();

        $this->assertSame(0, AuditLog::count());
    }

    public function test_edit_form_has_no_password_field(): void
    {
        Livewire::test(EditAdmin::class, ['record' => $this->me->getKey()])
            ->assertFormFieldIsHidden('password')->assertFormFieldIsHidden('password_confirmation');
    }

    public function test_deactivate_and_activate_with_audit(): void
    {
        $other = Admin::factory()->create(['email' => 'b@astex.bg']);

        Livewire::test(ListAdmins::class)
            ->callTableAction('deactivate', $other)->assertNotified('Администраторът е деактивиран.')
            ->callTableAction('activate', $other)->assertNotified('Администраторът е активиран.');

        $this->assertTrue($other->fresh()->is_active);
        $this->assertSame(
            [['archive', 'Деактивиран администратор: b@astex.bg'], ['restore', 'Активиран администратор: b@astex.bg']],
            AuditLog::orderBy('id')->get()->map(fn ($l) => [$l->action, $l->summary])->all(),
        );
    }

    public function test_you_cannot_deactivate_yourself(): void
    {
        Admin::factory()->create();

        Livewire::test(ListAdmins::class)
            ->callTableAction('deactivate', $this->me)
            ->assertNotified('Не можете да деактивирате собствения си акаунт.');

        $this->assertTrue($this->me->fresh()->is_active);
        $this->assertSame(0, AuditLog::count());
    }

    public function test_you_cannot_deactivate_the_last_active_admin(): void
    {
        // Reachable when the actor is not the target but is no longer active (stale session, race): only `me` is active.
        $staleActor = Admin::factory()->inactive()->create();

        try {
            app(AdminManager::class)->deactivate($this->me, $staleActor);
            $this->fail('the last active admin must stay');
        } catch (AdminRuleException $e) {
            $this->assertSame('Трябва да остане поне един активен администратор.', $e->getMessage());
        }

        $this->assertTrue($this->me->fresh()->is_active);
        $this->assertSame(0, AuditLog::count());
    }

    public function test_deactivation_ends_that_admins_session(): void
    {
        $other = Admin::factory()->create();
        app(AdminManager::class)->deactivate($other, $this->me);

        $this->actingAs($other->fresh(), 'admin');
        $session = new Store('s', new ArraySessionHandler(120));
        $session->start();
        $request = Request::create('/admin');
        $request->setLaravelSession($session);
        $this->app->instance('request', $request);

        $response = (new EnsureAdminSessionFresh)->handle($request, fn () => response('ok'));

        $this->assertSame(302, $response->getStatusCode());
        $this->assertGuest('admin');
    }

    public function test_inactive_admin_cannot_log_in(): void
    {
        $this->assertFalse(Admin::factory()->inactive()->make()->canAccessPanel(Filament::getCurrentPanel()));
    }

    public function test_there_is_no_delete_route(): void
    {
        $this->delete("/admin/admins/{$this->me->id}")->assertNotFound();
        $this->assertTrue(Admin::whereKey($this->me->id)->exists());
    }

    public function test_cli_command_sets_a_password_and_audits_it(): void
    {
        $this->me->update(['password_changed_at' => now()->subDay()]);

        $this->artisan('astex:admin-password', ['email' => 'ME@astex.bg'])
            ->expectsQuestion('Нова парола', 'cli-new-password-1')
            ->expectsQuestion('Повторете новата парола', 'cli-new-password-1')
            ->assertSuccessful();

        $this->assertTrue(Hash::check('cli-new-password-1', $this->me->fresh()->password));
        $this->assertTrue($this->me->fresh()->password_changed_at->isToday());
        $this->assertSame('Сменена парола (CLI)', AuditLog::sole()->summary);
    }

    public function test_cli_command_rejects_bad_input(): void
    {
        $this->artisan('astex:admin-password', ['email' => 'nobody@astex.bg'])->assertFailed();

        $this->artisan('astex:admin-password', ['email' => 'me@astex.bg'])
            ->expectsQuestion('Нова парола', 'short')
            ->assertFailed();

        $this->artisan('astex:admin-password', ['email' => 'me@astex.bg'])
            ->expectsQuestion('Нова парола', 'cli-new-password-1')
            ->expectsQuestion('Повторете новата парола', 'cli-other-password-2')
            ->assertFailed();

        $this->assertTrue(Hash::check('test-admin-123456', $this->me->fresh()->password));
    }
}
