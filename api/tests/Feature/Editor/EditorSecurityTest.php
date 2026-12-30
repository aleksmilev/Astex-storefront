<?php

namespace Tests\Feature\Editor;

use App\Models\Admin;
use App\Models\Customer;
use Database\Seeders\ContentAssetsSeeder;
use Database\Seeders\InfoPagesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Every /api/editor route against every kind of visitor. A new editor route must be added to the table
 * (the last test fails until it is), so none can be shipped without an access check.
 */
class EditorSecurityTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{string, string}> */
    public static function routes(): array
    {
        return [
            'logout' => ['POST', '/api/editor/logout'],
            'registry' => ['GET', '/api/editor/registry'],
            'save group' => ['PUT', '/api/editor/content/home.hero'],
            'reset group' => ['DELETE', '/api/editor/content/home.hero'],
            'upload' => ['POST', '/api/editor/images'],
            'read info page' => ['GET', '/api/editor/info-pages/kontakti'],
            'save info page' => ['PUT', '/api/editor/info-pages/kontakti'],
        ];
    }

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->seed(ContentAssetsSeeder::class);
        $this->seed(InfoPagesSeeder::class);
    }

    #[DataProvider('routes')]
    public function test_guest_is_unauthorized(string $method, string $uri): void
    {
        $this->json($method, $uri)->assertUnauthorized()->assertHeader('Cache-Control', 'no-store, private');
    }

    #[DataProvider('routes')]
    public function test_customer_is_forbidden(string $method, string $uri): void
    {
        $this->actingAs(Customer::factory()->create(), 'customer');

        $this->json($method, $uri)->assertForbidden();
    }

    #[DataProvider('routes')]
    public function test_a_deactivated_admin_is_treated_as_logged_out(string $method, string $uri): void
    {
        $this->actingAs(Admin::factory()->create(['is_active' => false]), 'admin');

        $this->json($method, $uri)->assertUnauthorized();
    }

    #[DataProvider('routes')]
    public function test_admin_gets_past_the_access_checks(string $method, string $uri): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');

        $status = $this->json($method, $uri)->getStatusCode();

        $this->assertNotContains($status, [401, 403, 419], "$method $uri answered $status");
    }

    public function test_every_editor_route_is_in_the_table(): void
    {
        $registered = collect(Route::getRoutes()->getRoutes())
            ->filter(fn ($r) => str_starts_with($r->uri(), 'api/editor/') && $r->uri() !== 'api/editor/session')
            ->flatMap(fn ($r) => collect($r->methods())->reject(fn ($m) => in_array($m, ['HEAD', 'OPTIONS']))
                ->map(fn ($m) => $m.' /'.preg_replace('/\{[^}]+\}/', '*', $r->uri())))
            ->sort()->values()->all();

        $covered = collect(self::routes())
            ->map(fn ($r) => $r[0].' '.preg_replace('#/(home\.hero|kontakti)$#', '/*', $r[1]))
            ->sort()->values()->all();

        $this->assertSame($registered, $covered);
    }

    public function test_the_session_probe_is_the_only_public_editor_route(): void
    {
        $this->getJson('/api/editor/session')->assertOk()->assertHeader('Cache-Control', 'no-store, private');
    }
}
