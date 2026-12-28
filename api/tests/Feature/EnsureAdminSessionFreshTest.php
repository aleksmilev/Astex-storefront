<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureAdminSessionFresh;
use App\Models\Admin;
use App\Models\AuditLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Session\ArraySessionHandler;
use Illuminate\Session\Store;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class EnsureAdminSessionFreshTest extends TestCase
{
    use RefreshDatabase;

    private Store $session;

    protected function setUp(): void
    {
        parent::setUp();

        $this->session = new Store('admin-test', new ArraySessionHandler(120));
        $this->session->start();
    }

    /** Stamps the session like the login page does. */
    private function startSessionFor(Admin $admin): void
    {
        $this->session->put([
            'admin_login_at' => now()->timestamp,
            'admin_last_seen_at' => now()->timestamp,
            'admin_pwd_at' => $admin->password_changed_at?->timestamp ?? 0,
        ]);
    }

    /** One request through the middleware, sharing the same session store. Returns the response. */
    private function request(array $headers = [])
    {
        $request = Request::create('/admin', 'GET', server: $headers);
        $request->setLaravelSession($this->session);
        $this->app->instance('request', $request); // as in a real request: listeners read request()

        return (new EnsureAdminSessionFresh)->handle($request, fn () => response('ok'));
    }

    private function assertKicked($response): void
    {
        $this->assertGuest('admin');
        $this->assertSame(302, $response->getStatusCode());
        $this->assertStringEndsWith('/admin/login', $response->headers->get('Location'));
        $this->assertSame('Сесията изтече. Влезте отново.', $this->session->get('admin_session_expired'));
    }

    public function test_activity_within_two_hours_keeps_the_session(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');
        $this->startSessionFor($admin);

        $this->travel(1)->hours();
        $this->travel(59)->minutes();

        $this->assertSame('ok', $this->request()->getContent());
        $this->assertAuthenticatedAs($admin, 'admin');
    }

    public function test_two_hours_and_a_minute_of_idle_logs_out_with_the_notice(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');
        $this->startSessionFor($admin);

        $this->travel(2)->hours();
        $this->travel(1)->minutes();

        $this->assertKicked($this->request());
    }

    public function test_twelve_hours_after_login_logs_out_despite_constant_activity(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');
        $this->startSessionFor($admin);

        for ($hour = 1; $hour <= 11; $hour++) {
            $this->travel(1)->hours();
            $this->assertSame('ok', $this->request()->getContent(), "hour {$hour}");
        }

        $this->travel(59)->minutes();
        $this->assertSame('ok', $this->request()->getContent());

        $this->travel(2)->minutes(); // 12 h 1 min since login
        $this->assertKicked($this->request());
    }

    public function test_password_change_after_login_logs_out(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');
        $this->startSessionFor($admin);

        $this->travel(5)->minutes();
        $admin->forceFill(['password_changed_at' => now()])->save(); // done from another session

        $this->assertKicked($this->request());
    }

    public function test_deactivated_admin_is_logged_out(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');
        $this->startSessionFor($admin);

        $admin->update(['is_active' => false]);

        $this->assertKicked($this->request());
    }

    public function test_expiry_does_not_write_a_logout_audit_entry(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');
        $this->startSessionFor($admin);
        $this->travel(3)->hours();

        $this->request();

        $this->assertSame(0, AuditLog::count());
    }

    public function test_session_without_stamps_starts_fresh_and_is_stamped(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');

        $this->assertSame('ok', $this->request()->getContent());
        $this->assertNotNull($this->session->get('admin_login_at'));
    }

    public function test_guests_pass_through(): void
    {
        $this->assertSame('ok', $this->request()->getContent());
    }

    public function test_json_requests_get_401_with_the_message(): void
    {
        Route::middleware(['web', 'auth:admin', 'admin.fresh'])->get('/api/editor-test', fn () => ['ok' => true]);
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');

        $this->withSession(['admin_login_at' => now()->subHours(13)->timestamp, 'admin_last_seen_at' => now()->timestamp, 'admin_pwd_at' => $admin->password_changed_at->timestamp])
            ->getJson('/api/editor-test')
            ->assertStatus(401)
            ->assertExactJson(['message' => 'Сесията изтече. Влезте отново.']);

        $this->assertGuest('admin');
    }

    public function test_json_route_works_for_a_fresh_session(): void
    {
        Route::middleware(['web', 'auth:admin', 'admin.fresh'])->get('/api/editor-test', fn () => ['ok' => true]);
        $this->actingAs(Admin::factory()->create(), 'admin');

        $this->getJson('/api/editor-test')->assertOk()->assertJson(['ok' => true]);
    }

    public function test_panel_request_redirects_to_login_and_the_login_page_shows_the_notice(): void
    {
        $admin = Admin::factory()->create();
        $this->actingAs($admin, 'admin');

        $this->withSession(['admin_login_at' => now()->subHours(13)->timestamp, 'admin_last_seen_at' => now()->timestamp, 'admin_pwd_at' => $admin->password_changed_at->timestamp])
            ->get('/admin')
            ->assertRedirect('/admin/login')
            ->assertSessionHas('admin_session_expired', 'Сесията изтече. Влезте отново.');

        $this->assertGuest('admin');
    }

    public function test_login_page_renders_the_flashed_notice(): void
    {
        $this->withSession(['admin_session_expired' => 'Сесията изтече. Влезте отново.'])
            ->get('/admin/login')
            ->assertOk()
            ->assertSee('Сесията изтече. Влезте отново.');
    }

    public function test_example_env_session_lifetime_covers_the_admin_idle_timeout(): void
    {
        preg_match('/^SESSION_LIFETIME=(\d+)/m', file_get_contents(base_path('.env.example')), $match);

        $this->assertGreaterThanOrEqual(120, (int) $match[1]);
    }
}
