<?php

namespace Tests\Feature\Editor;

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\ContentEntry;
use App\Models\Customer;
use App\Models\InfoPage;
use App\Services\Content\ContentCache;
use Database\Seeders\ContentAssetsSeeder;
use Database\Seeders\InfoPagesSeeder;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class EditorApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Cache::flush();
        $this->seed(ContentAssetsSeeder::class);
        $this->seed(InfoPagesSeeder::class);
    }

    private function admin(): Admin
    {
        $admin = Admin::factory()->create(['name' => 'Мария']);
        $this->actingAs($admin, 'admin');

        return $admin;
    }

    /** @return array<string, array{string, string}> */
    public static function writeRoutes(): array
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

    public function test_session_for_a_guest_is_null_and_not_cacheable(): void
    {
        $this->getJson('/api/editor/session')
            ->assertOk()->assertExactJson(['admin' => null])
            ->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_session_for_a_customer_is_null(): void
    {
        $this->actingAs(Customer::factory()->create(), 'customer');

        $this->getJson('/api/editor/session')->assertOk()->assertExactJson(['admin' => null]);
    }

    public function test_session_for_an_admin_has_the_name_and_admin_urls(): void
    {
        $admin = $this->admin();

        $json = $this->getJson('/api/editor/session')->assertOk()
            ->assertJsonPath('admin', ['id' => $admin->id, 'name' => 'Мария'])
            ->json('urls');

        $this->assertSame(rtrim(config('app.url'), '/').'/admin', $json['panel']);
        $this->assertStringEndsWith('/admin/my-account', $json['account']);
        $this->assertSame('/api/editor/logout', $json['logout']);
        $this->assertStringEndsWith('/admin/products/{id}/edit', $json['product_edit']);
        $this->assertStringEndsWith('/admin/categories/{id}/edit', $json['category_edit']);
    }

    #[DataProvider('writeRoutes')]
    public function test_guests_get_401(string $method, string $uri): void
    {
        $this->json($method, $uri)->assertStatus(401);
    }

    #[DataProvider('writeRoutes')]
    public function test_customers_get_403(string $method, string $uri): void
    {
        $this->actingAs(Customer::factory()->create(), 'customer');

        $this->json($method, $uri)->assertStatus(403);
    }

    #[DataProvider('writeRoutes')]
    public function test_responses_are_never_stored(string $method, string $uri): void
    {
        $this->admin();

        $this->json($method, $uri)->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_an_idle_expired_admin_gets_401(): void
    {
        $admin = $this->admin();

        $this->withSession([
            'admin_login_at' => now()->subMinutes(10)->timestamp,
            'admin_last_seen_at' => now()->subHours(3)->timestamp,
            'admin_pwd_at' => $admin->password_changed_at->timestamp,
        ])->getJson('/api/editor/registry')->assertStatus(401);
    }

    public function test_writes_without_a_csrf_token_get_419(): void
    {
        $this->app->bind(PreventRequestForgery::class, fn ($app) => new class($app, $app['encrypter']) extends PreventRequestForgery
        {
            protected function runningUnitTests()
            {
                return false;
            }
        });
        $this->admin();

        $this->putJson('/api/editor/content/home.hero', ['values' => ['home.hero.cta' => 'Нов']])->assertStatus(419);
        $this->assertNull(ContentEntry::find('home.hero.cta'));
    }

    public function test_registry_lists_groups_with_effective_values_and_overridden_flags(): void
    {
        $this->admin();
        ContentEntry::create(['key' => 'home.hero.cta', 'value' => 'Към продуктите']);

        $groups = collect($this->getJson('/api/editor/registry')->assertOk()->json('data'));

        $this->assertSame(
            ['shared.topbar', 'shared.brand', 'shared.footer', 'home.hero', 'home.strip', 'home.top', 'home.info.0', 'home.info.1', 'home.packs', 'home.promo', 'home.how', 'info.contact'],
            $groups->pluck('id')->all(),
        );

        $hero = $groups->firstWhere('id', 'home.hero');
        $this->assertTrue($hero['overridden']);
        $this->assertFalse($groups->firstWhere('id', 'home.how')['overridden']);
        $this->assertSame('home', $hero['page']);

        $cta = collect($hero['fields'])->firstWhere('key', 'home.hero.cta');
        $this->assertSame('Към продуктите', $cta['value']);
        $this->assertSame('Разгледай продуктите', $cta['default']);
        $this->assertSame(['key', 'label', 'type', 'max', 'value', 'default'], array_keys($cta));

        $image = $hero['images'][0];
        $this->assertSame('home.hero', $image['key']);
        $this->assertNotEmpty($image['value']['url']);
        $this->assertNotEmpty($image['default']['path']);

        $strip = $groups->firstWhere('id', 'home.strip');
        $this->assertSame(['heading' => 'Предимство 1'], $strip['fields'][0]);
    }

    public function test_saving_a_group_stores_audits_bumps_the_cache_and_shows_in_public_content(): void
    {
        $this->admin();
        $version = app(ContentCache::class)->version();

        $this->putJson('/api/editor/content/home.hero', ['values' => ['home.hero.title' => "Нов заглавен\nтекст"]])
            ->assertOk()
            ->assertJsonPath('data.id', 'home.hero')
            ->assertJsonPath('data.overridden', true)
            ->assertJsonPath('data.fields.0.value', "Нов заглавен\nтекст");

        $this->assertSame($version + 1, app(ContentCache::class)->version());
        $this->assertSame('Редактирана част от сайта: Основен банер', AuditLog::sole()->summary);
        $this->getJson('/api/content?groups=home')->tap(fn ($r) => $this->assertSame("Нов заглавен\nтекст", $r->json('texts')['home.hero.title']));
    }

    public function test_saving_validates_with_the_demo_messages(): void
    {
        $this->admin();

        $this->putJson('/api/editor/content/shared.topbar', ['values' => ['shared.phone' => '']])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Попълнете „Телефон“.'], $r->json('errors')['shared.phone']));
        $this->putJson('/api/editor/content/shared.topbar', ['values' => ['shared.phone' => str_repeat('1', 30)]])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['„Телефон“ е твърде дълго.'], $r->json('errors')['shared.phone']));
        $this->putJson('/api/editor/content/shared.topbar', ['values' => ['shared.phone' => 'abc']])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Въведете валиден телефон за „Телефон“.'], $r->json('errors')['shared.phone']));
        $this->putJson('/api/editor/content/shared.topbar', ['values' => ['shared.email' => 'no-at']])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Въведете валиден имейл за „Имейл“.'], $r->json('errors')['shared.email']));
        $this->putJson('/api/editor/content/shared.topbar', ['values' => ['shared.link1.href' => 'javascript:alert(1)']])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Въведете валиден адрес за „Адрес“.'], $r->json('errors')['shared.link1.href']));

        $this->assertSame(0, ContentEntry::count());
        $this->assertSame(0, AuditLog::count());
    }

    public function test_unknown_group_is_404_and_unknown_keys_are_422(): void
    {
        $this->admin();

        $this->putJson('/api/editor/content/nope', ['values' => []])->assertStatus(404);
        $this->deleteJson('/api/editor/content/nope')->assertStatus(404);
        $this->putJson('/api/editor/content/home.hero', ['values' => ['shared.phone' => '+359 2 111 11 11']])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Непознато поле.'], $r->json('errors')['shared.phone']));
        $this->assertSame(0, ContentEntry::count());
    }

    public function test_shared_phone_is_stored_once_and_seen_in_both_groups(): void
    {
        $this->admin();

        $this->putJson('/api/editor/content/shared.footer', ['values' => ['shared.phone' => '+359 2 111 11 11']])->assertOk();

        $this->assertSame(1, ContentEntry::where('key', 'shared.phone')->count());
        $groups = collect($this->getJson('/api/editor/registry')->json('data'));
        foreach (['shared.topbar', 'shared.footer'] as $id) {
            $phone = collect($groups->firstWhere('id', $id)['fields'])->firstWhere('key', 'shared.phone');
            $this->assertSame('+359 2 111 11 11', $phone['value'], $id);
        }
    }

    public function test_image_slots_are_saved_from_an_uploaded_path(): void
    {
        Bus::fake();
        $this->admin();

        $path = $this->postJson('/api/editor/images', ['image' => UploadedFile::fake()->image('a.png', 40, 30)])
            ->assertCreated()->json('path');

        $this->putJson('/api/editor/content/home.hero', ['images' => ['home.hero' => ['path' => $path, 'alt' => 'Нова снимка']]])
            ->assertOk()
            ->assertJsonPath('data.images.0.value.path', $path)
            ->assertJsonPath('data.images.0.value.alt', 'Нова снимка');

        $this->putJson('/api/editor/content/home.hero', ['images' => ['home.hero' => ['path' => 'content/missing.png', 'alt' => 'x']]])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Качете изображение за „Снимка на банера“.'], $r->json('errors')['home.hero']));
        $this->putJson('/api/editor/content/home.hero', ['images' => ['home.hero' => ['path' => $path, 'alt' => str_repeat('а', 251)]]])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['„Алтернативен текст“ е твърде дълго.'], $r->json('errors')['home.hero']));
    }

    public function test_reset_removes_the_overrides_audits_and_bumps_the_cache(): void
    {
        $admin = $this->admin();
        ContentEntry::create(['key' => 'home.hero.title', 'value' => 'Друго', 'updated_by_admin_id' => $admin->id]);
        $version = app(ContentCache::class)->version();

        $this->deleteJson('/api/editor/content/home.hero')
            ->assertOk()->assertJsonPath('data.overridden', false)
            ->assertJsonPath('data.fields.0.value', "Техника за работа.\nИ за всеки ден.");

        $this->assertSame(0, ContentEntry::count());
        $this->assertSame($version + 1, app(ContentCache::class)->version());
        $this->assertSame('Върната по подразбиране част от сайта: Основен банер', AuditLog::sole()->summary);
    }

    public function test_upload_returns_path_url_and_size(): void
    {
        $this->admin();

        $response = $this->postJson('/api/editor/images', ['image' => UploadedFile::fake()->image('a.jpg', 80, 50)])
            ->assertCreated();

        $this->assertStringStartsWith('content/', $response->json('path'));
        $this->assertStringContainsString($response->json('path'), $response->json('url'));
        $this->assertSame([80, 50], [$response->json('width'), $response->json('height')]);
        Storage::disk('public')->assertExists($response->json('path'));
        $this->assertSame(0, AuditLog::count());
    }

    public function test_upload_rejects_wrong_types_and_big_files(): void
    {
        $this->admin();

        $this->postJson('/api/editor/images', ['image' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Позволени са JPG, PNG, WebP и AVIF.'], $r->json('errors')['image']));
        $big = UploadedFile::fake()->image('big.png');
        file_put_contents($big->getRealPath(), str_repeat("\0", 16 * 1024 * 1024), FILE_APPEND);
        $this->postJson('/api/editor/images', ['image' => $big])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Файлът е по-голям от 15 MB.'], $r->json('errors')['image']));
        $this->postJson('/api/editor/images', [])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Изображението не може да бъде прочетено.'], $r->json('errors')['image']));
    }

    public function test_info_page_is_read_raw_with_placeholders(): void
    {
        $this->admin();
        $page = InfoPage::where('slug', 'dostavka-i-plashtane')->firstOrFail();
        $page->update(['sections' => [['heading' => 'Връзка', 'html' => '<p>Тел. {{phone}}</p>']]]);

        $this->getJson('/api/editor/info-pages/dostavka-i-plashtane')->assertOk()
            ->assertJsonPath('data.sections.0.html', '<p>Тел. {{phone}}</p>')
            ->assertJsonPath('data.key', 'delivery');
        $this->getJson('/api/editor/info-pages/nope')->assertStatus(404);
    }

    public function test_saving_an_info_page_sanitizes_audits_and_bumps_the_cache(): void
    {
        $this->admin();
        $version = app(ContentCache::class)->version();

        $this->putJson('/api/editor/info-pages/chesto-zadavani-vaprosi', [
            'title' => 'ЧЗВ',
            'lead' => 'Отговори',
            'sections' => [[
                'heading' => 'Въпрос',
                'html' => '<p onclick="x()">Здравей<script>alert(1)</script></p><details><summary>Q</summary><p>A</p></details><img src=x onerror=y>',
            ]],
        ])->assertOk()->assertJsonPath('data.title', 'ЧЗВ');

        $html = InfoPage::where('slug', 'chesto-zadavani-vaprosi')->firstOrFail()->sections[0]['html'];
        $this->assertStringNotContainsString('script', $html);
        $this->assertStringNotContainsString('onclick', $html);
        $this->assertStringNotContainsString('<img', $html);
        $this->assertStringContainsString('<details><summary>Q</summary>', $html);
        $this->assertSame($version + 1, app(ContentCache::class)->version());
        $this->assertSame('Редактирана страница: ЧЗВ', AuditLog::sole()->summary);
    }

    public function test_info_page_validation(): void
    {
        $this->admin();
        $url = '/api/editor/info-pages/kontakti';

        $this->putJson($url, ['title' => '', 'lead' => str_repeat('а', 601), 'sections' => [['heading' => '', 'html' => '']]])
            ->assertStatus(422)
            ->assertJsonPath('errors.title.0', 'Попълнете „Заглавие“.')
            ->assertJsonPath('errors.lead.0', '„Въведение“ е твърде дълго.')
            ->tap(function ($r) {
                $this->assertSame(['Попълнете „Заглавие на раздела“.'], $r->json('errors')['sections.0.heading']);
                $this->assertSame(['Попълнете „Съдържание“.'], $r->json('errors')['sections.0.html']);
            });

        $this->putJson($url, ['title' => 'A', 'lead' => 'B', 'sections' => []])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Добавете поне един раздел.'], $r->json('errors')['sections']));

        $many = array_fill(0, 21, ['heading' => 'H', 'html' => '<p>x</p>']);
        $this->putJson($url, ['title' => 'A', 'lead' => 'B', 'sections' => $many])
            ->assertStatus(422)->tap(fn ($r) => $this->assertSame(['Най-много 20 раздела.'], $r->json('errors')['sections']));
        $this->putJson('/api/editor/info-pages/nope', ['title' => 'A', 'lead' => 'B', 'sections' => $many])->assertStatus(404);
    }

    public function test_logout_ends_only_the_admin_login(): void
    {
        $this->admin();
        $customer = Customer::factory()->create();
        $this->actingAs($customer, 'customer');

        $this->postJson('/api/editor/logout')->assertNoContent();

        $this->assertGuest('admin');
        $this->assertAuthenticatedAs($customer, 'customer');
    }
}
