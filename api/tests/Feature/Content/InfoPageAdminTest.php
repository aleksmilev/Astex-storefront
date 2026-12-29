<?php

namespace Tests\Feature\Content;

use App\Filament\Resources\InfoPageResource;
use App\Filament\Resources\InfoPageResource\Pages\EditInfoPage;
use App\Filament\Resources\InfoPageResource\Pages\ListInfoPages;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\InfoPage;
use App\Services\Content\ContentCache;
use Database\Seeders\InfoPagesSeeder;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;
use Tests\TestCase;

class InfoPageAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Cache::flush();
        $this->seed(InfoPagesSeeder::class);
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
    }

    private function page(string $key): InfoPage
    {
        return InfoPage::where('key', $key)->firstOrFail();
    }

    public function test_list_shows_the_columns_without_create_or_delete(): void
    {
        Livewire::test(ListInfoPages::class)
            ->assertCanSeeTableRecords(InfoPage::all())
            ->assertSee('/info/dostavka-i-plashtane')
            ->assertSee('За Astex')
            ->assertSee('Нужен преглед')
            ->assertDontSee('Създай');

        $this->assertFalse(InfoPageResource::canCreate());
        $this->assertFalse(InfoPageResource::canDeleteAny());
        $this->assertArrayNotHasKey('create', InfoPageResource::getPages());
        $this->get('/admin/info-pages/create')->assertNotFound();
    }

    public function test_list_is_ordered_by_position(): void
    {
        Livewire::test(ListInfoPages::class)
            ->assertCanSeeTableRecords(InfoPage::orderBy('position')->get(), inOrder: true);
    }

    public function test_edit_form_shows_title_sections_hint_and_a_sanitized_preview(): void
    {
        $page = $this->page('delivery');
        $page->update(['sections' => [['heading' => 'Първи', 'html' => '<p>ok</p><script>alert(1)</script>']]]);

        $this->get(InfoPageResource::getUrl('edit', ['record' => $page]))
            ->assertOk()
            ->assertSee('Заглавие на раздела')
            ->assertSee('Добави раздел')
            ->assertSee('Позволени: p, a, h3, ul, ol, li, strong, em, br, table, details, summary.', false)
            ->assertSee('{{phone}}', false)
            ->assertSee('Преглед:')
            ->assertSee('Нужен правен преглед')
            ->assertDontSee('<script>alert(1)</script>', false);
    }

    public function test_save_sanitizes_audits_and_updates_the_api(): void
    {
        $page = $this->page('delivery');

        Livewire::test(EditInfoPage::class, ['record' => $page->getRouteKey()])
            ->fillForm([
                'title' => 'Доставка (ново)',
                'sections' => [['heading' => 'Нов раздел', 'html' => '<script>x</script><p onclick="y">текст</p>']],
            ])
            ->call('save')
            ->assertHasNoFormErrors()
            ->assertNotified('Промените са запазени.');

        $fresh = $page->fresh();
        $this->assertSame('Доставка (ново)', $fresh->title);
        $this->assertEquals([['heading' => 'Нов раздел', 'html' => '<p>текст</p>']], $fresh->sections);
        $this->assertSame('Редактирана страница: Доставка (ново)', AuditLog::sole()->summary);
        $this->getJson('/api/info-pages/dostavka-i-plashtane')->assertJsonPath('title', 'Доставка (ново)');
    }

    public function test_required_heading_shows_the_demo_message_on_the_right_row(): void
    {
        $page = $this->page('delivery');

        $test = Livewire::test(EditInfoPage::class, ['record' => $page->getRouteKey()])
            ->fillForm(['sections' => [['heading' => 'Първи', 'html' => '<p>a</p>'], ['heading' => '', 'html' => '<p>b</p>']]])
            ->call('save');

        $errors = $test->errors()->toArray();
        $this->assertCount(1, $errors);
        $key = array_key_first($errors);
        $this->assertMatchesRegularExpression('/^data\.sections\.[^.]+\.heading$/', $key);
        $this->assertSame(['Попълнете „Заглавие на раздела“.'], $errors[$key]);

        $this->assertSame(0, AuditLog::count());
    }

    public function test_title_and_empty_sections_are_validated_by_the_service(): void
    {
        $page = $this->page('delivery');

        Livewire::test(EditInfoPage::class, ['record' => $page->getRouteKey()])
            ->fillForm(['title' => '', 'sections' => []])
            ->call('save')
            ->assertHasFormErrors(['title', 'sections']);
    }

    public function test_unchanged_save_writes_nothing(): void
    {
        $page = $this->page('faq');
        $before = app(ContentCache::class)->version();

        Livewire::test(EditInfoPage::class, ['record' => $page->getRouteKey()])->call('save')->assertHasNoFormErrors();

        $this->assertSame(0, AuditLog::count());
        $this->assertSame($before, app(ContentCache::class)->version());
    }

    public function test_legal_review_toggle_persists(): void
    {
        $page = $this->page('terms');

        Livewire::test(EditInfoPage::class, ['record' => $page->getRouteKey()])
            ->assertFormSet(['needs_legal_review' => true])
            ->fillForm(['needs_legal_review' => false])
            ->call('save');

        $this->assertFalse($page->fresh()->needs_legal_review);
    }

    public function test_guests_cannot_reach_the_resource(): void
    {
        auth('admin')->logout();

        $this->get('/admin/info-pages')->assertRedirect();
    }
}
