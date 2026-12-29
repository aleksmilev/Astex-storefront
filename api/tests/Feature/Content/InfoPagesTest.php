<?php

namespace Tests\Feature\Content;

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\InfoPage;
use App\Services\Content\ContentCache;
use App\Services\Content\ContentRepository;
use App\Services\Content\InfoPageService;
use Database\Seeders\InfoPagesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class InfoPagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Cache::flush();
        $this->seed(InfoPagesSeeder::class);
    }

    public function test_seeder_creates_the_twelve_pages_with_slugs_groups_and_legal_flags(): void
    {
        $this->assertSame(12, InfoPage::count());

        $slugs = InfoPage::orderBy('position')->pluck('slug', 'key')->all();
        $this->assertSame([
            'about' => 'za-nas', 'how' => 'kak-rabotim', 'contact' => 'kontakti',
            'returns' => 'vrashtane-na-stoka', 'delivery' => 'dostavka-i-plashtane', 'warranty' => 'garantsia-i-servis', 'faq' => 'chesto-zadavani-vaprosi',
            'services' => 'uslugi-i-poddrazhka', 'discount' => 'otstapki-za-kolichestvo',
            'terms' => 'obshti-uslovia', 'privacy' => 'poveritelnost', 'cookies' => 'biskvitki',
        ], $slugs);

        $this->assertEqualsCanonicalizing(['terms', 'privacy', 'cookies'], InfoPage::where('needs_legal_review', true)->pluck('key')->all());
    }

    public function test_seeded_html_has_no_legacy_links_classes_or_demo_wording(): void
    {
        foreach (InfoPage::all() as $page) {
            $text = mb_strtolower($page->title.$page->lead.json_encode($page->sections, JSON_UNESCAPED_UNICODE));

            foreach (['.html', 'class=', 'демонстрац', 'прототип', 'примерн'] as $bad) {
                $this->assertStringNotContainsString($bad, $text, "{$page->key} contains $bad");
            }
        }
    }

    public function test_seeder_applies_the_planned_rewrites(): void
    {
        $contact = InfoPage::where('key', 'contact')->first();
        $this->assertCount(1, $contact->sections);
        $this->assertSame('<p>{{phone}} · {{email}}</p>', $contact->sections[0]['html']);

        $services = InfoPage::where('key', 'services')->first();
        $this->assertStringNotContainsString('<a', $services->sections[3]['html']);
        $this->assertNotNull($services->photo_path);

        $how = InfoPage::where('key', 'how')->first();
        $last = $how->sections[count($how->sections) - 1];
        $this->assertSame('Готови ли сте да започнем?', $last['heading']);
        $this->assertStringNotContainsString('<a', $last['html']);
        $this->assertStringContainsString('href="/info/kontakti"', $how->sections[0]['html']);
        $this->assertStringContainsString('href="/info/dostavka-i-plashtane"', $how->sections[2]['html']);

        $this->assertStringStartsWith('<p>Гаранционните срокове са', InfoPage::where('key', 'warranty')->first()->sections[0]['html']);
        $this->assertSame('Общи условия за поръчки и запитвания от фирмени клиенти в онлайн магазина на Astex.', InfoPage::where('key', 'terms')->first()->lead);
        $this->assertStringContainsString('astex_guest', json_encode(InfoPage::where('key', 'cookies')->first()->sections, JSON_UNESCAPED_UNICODE));
    }

    public function test_seeder_does_not_overwrite_edited_pages(): void
    {
        InfoPage::where('key', 'about')->update(['title' => 'Редактирана']);

        $this->seed(InfoPagesSeeder::class);

        $this->assertSame('Редактирана', InfoPage::where('key', 'about')->value('title'));
        $this->assertSame(12, InfoPage::count());
    }

    public function test_list_is_grouped_in_nav_order(): void
    {
        $groups = $this->getJson('/api/info-pages')->assertOk()->json('groups');

        $this->assertSame(['За Astex', 'Поръчки и обслужване', 'Решения за фирми', 'Условия и данни'], array_column($groups, 'name'));
        $this->assertSame(['about', 'how', 'contact'], array_column($groups[0]['pages'], 'key'));
        $this->assertSame(['returns', 'delivery', 'warranty', 'faq'], array_column($groups[1]['pages'], 'key'));
        $this->assertSame(['key' => 'about', 'slug' => 'za-nas', 'title' => 'За нас'], $groups[0]['pages'][0]);
    }

    public function test_show_returns_the_page_and_the_delivery_table(): void
    {
        $page = $this->getJson('/api/info-pages/dostavka-i-plashtane')->assertOk()->json();

        $this->assertSame('delivery', $page['key']);
        $this->assertNull($page['photo']);
        $this->assertStringContainsString('<table>', $page['sections'][0]['html']);
    }

    public function test_photo_is_returned_with_the_title_as_alt(): void
    {
        $photo = $this->getJson('/api/info-pages/za-nas')->json('photo');

        $this->assertSame('За нас', $photo['alt']);
        $this->assertStringStartsWith('/storage/info/', $photo['url']);
    }

    public function test_unknown_slug_is_404(): void
    {
        $this->getJson('/api/info-pages/nqma')->assertNotFound()->assertExactJson(['message' => 'Страницата не е намерена.']);
    }

    public function test_placeholders_follow_the_current_content_and_are_escaped(): void
    {
        $this->assertSame('<p>+359 2 000 00 00 · office@astex.example</p>', $this->getJson('/api/info-pages/kontakti')->json('sections.0.html'));

        $admin = Admin::factory()->create();
        app(ContentRepository::class)->saveGroup('shared.footer', ['shared.phone' => '+359 2 111 11 11', 'shared.company' => 'A & B <i>'], [], $admin);

        $this->assertSame('<p>+359 2 111 11 11 · office@astex.example</p>', $this->getJson('/api/info-pages/kontakti')->json('sections.0.html'));

        InfoPage::where('key', 'contact')->update(['sections' => [['heading' => 'x', 'html' => '<p>{{company}} {{eik}} {{address}}</p>']]]);
        app(ContentCache::class)->bump();

        $this->assertSame('<p>A &amp; B &lt;i&gt; 000000000 София, Бизнес парк, сграда 7</p>', $this->getJson('/api/info-pages/kontakti')->json('sections.0.html'));
    }

    public function test_save_sanitizes_only_changed_sections_audits_and_bumps(): void
    {
        $admin = Admin::factory()->create();
        $service = app(InfoPageService::class);
        $page = InfoPage::where('slug', 'dostavka-i-plashtane')->first();
        $legacy = '<p class="old" style="x">stays as stored</p>';
        $sections = $page->sections;
        $sections[1]['html'] = $legacy;
        $page->update(['sections' => $sections]);
        $before = app(ContentCache::class)->version();

        $changed = $service->save('dostavka-i-plashtane', [
            'title' => 'Нов  заглавие ',
            'sections' => [
                ['heading' => 'Първи', 'html' => '<script>x</script><p onclick="y">нов</p>'],
                ['heading' => 'Втори', 'html' => $legacy],
            ],
        ], $admin);

        $this->assertTrue($changed);
        $fresh = $page->fresh();
        $this->assertSame('Нов  заглавие', $fresh->title);
        $this->assertSame('<p>нов</p>', $fresh->sections[0]['html']);
        $this->assertSame($legacy, $fresh->sections[1]['html']);
        $this->assertSame($before + 1, app(ContentCache::class)->version());

        $log = AuditLog::sole();
        $this->assertSame(['update', 'info', 'delivery', 'Редактирана страница: Нов  заглавие'], [$log->action, $log->entity_type, $log->entity_id, $log->summary]);
    }

    public function test_save_without_changes_writes_nothing(): void
    {
        $admin = Admin::factory()->create();
        $page = InfoPage::where('key', 'faq')->first();
        $before = app(ContentCache::class)->version();

        $changed = app(InfoPageService::class)->save('chesto-zadavani-vaprosi', ['title' => $page->title, 'lead' => $page->lead, 'sections' => $page->sections], $admin);

        $this->assertFalse($changed);
        $this->assertSame(0, AuditLog::count());
        $this->assertSame($before, app(ContentCache::class)->version());
    }

    public function test_save_validation_messages(): void
    {
        $admin = Admin::factory()->create();

        try {
            app(InfoPageService::class)->save('za-nas', [
                'title' => '',
                'lead' => str_repeat('а', 601),
                'sections' => [['heading' => '', 'html' => '  '], ['heading' => str_repeat('а', 161), 'html' => str_repeat('а', 12001)]],
            ], $admin);
            $this->fail();
        } catch (ValidationException $e) {
            $this->assertSame([
                'title' => ['Попълнете „Заглавие“.'],
                'lead' => ['„Въведение“ е твърде дълго.'],
                'sections.0.heading' => ['Попълнете „Заглавие на раздела“.'],
                'sections.0.html' => ['Попълнете „Съдържание“.'],
                'sections.1.heading' => ['„Заглавие на раздела“ е твърде дълго.'],
                'sections.1.html' => ['„Съдържание“ е твърде дълго.'],
            ], $e->errors());
        }

        try {
            app(InfoPageService::class)->save('za-nas', ['sections' => []], $admin);
            $this->fail();
        } catch (ValidationException $e) {
            $this->assertSame(['sections' => ['Добавете поне един раздел.']], $e->errors());
        }

        $this->assertSame(0, AuditLog::count());
    }

    public function test_legal_flag_can_be_toggled(): void
    {
        app(InfoPageService::class)->save('obshti-uslovia', ['needs_legal_review' => false], Admin::factory()->create());

        $this->assertFalse(InfoPage::where('key', 'terms')->first()->needs_legal_review);
    }
}
