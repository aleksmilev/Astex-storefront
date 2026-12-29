<?php

namespace Tests\Feature\Content;

use App\Filament\Pages\HomePage;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Product;
use App\Services\Content\ContentCache;
use App\Services\Content\HomeLayoutService;
use Database\Seeders\HomeLayoutSeeder;
use Filament\Facades\Filament;
use Livewire\Livewire;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class HomePageAdminTest extends TestCase
{
    use SeedsDemoCatalog;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(HomeLayoutSeeder::class);
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
    }

    private function id(string $sku): int
    {
        return Product::where('sku', $sku)->value('id');
    }

    private function rows(array $ids): array
    {
        return array_map(fn ($id) => ['product_id' => $id], $ids);
    }

    public function test_guests_are_sent_to_login(): void
    {
        auth('admin')->logout();

        $this->get('/admin/home-page')->assertRedirect();
    }

    public function test_page_renders_the_hint_sections_and_defaults(): void
    {
        $this->get('/admin/home-page')
            ->assertOk()
            ->assertSee('Начална страница')
            ->assertSee('Нищо не се променя във витрината, докато не натиснете „Запази подредбата“. Най-много 12 продукта във всеки списък.', false)
            ->assertSee('Секции на началната страница')
            ->assertSee('Топ продукти за офиса')
            ->assertSee('Запази подредбата')
            ->assertSee('Отказ')
            ->assertSee('AX-1001')
            ->assertSee('Изберете продукт');
    }

    public function test_form_is_filled_from_the_stored_layout(): void
    {
        $test = Livewire::test(HomePage::class);

        $sections = array_values($test->get('data.sections'));
        $this->assertSame(['hero', 'strip', 'top', 'info', 'packs', 'promo', 'how'], array_column($sections, 'key'));
        $this->assertCount(8, $test->get('data.featured'));
        $this->assertCount(4, $test->get('data.popular'));
    }

    public function test_reorder_and_hide_persist_and_write_an_audit_row(): void
    {
        $test = Livewire::test(HomePage::class);
        $sections = array_reverse($test->get('data.sections'), true);
        $first = array_key_first($sections);
        $sections[$first]['visible'] = false; // "how" is now first and hidden

        $test->set('data.sections', $sections)
            ->call('save')
            ->assertNotified('Подредбата е запазена.');

        $layout = app(HomeLayoutService::class)->layout();
        $this->assertSame(['how', 'promo', 'packs', 'info', 'top', 'strip', 'hero'], array_column($layout['sections'], 'key'));
        $this->assertFalse($layout['sections'][0]['visible']);
        $this->assertSame('Редактирана начална страница', AuditLog::sole()->summary);
    }

    public function test_reordering_a_list_and_removing_a_row_persist(): void
    {
        $test = Livewire::test(HomePage::class);
        $featured = $test->get('data.featured');
        $keys = array_keys($featured);
        $reordered = [$keys[2] => $featured[$keys[2]], $keys[0] => $featured[$keys[0]]];

        $test->set('data.featured', $reordered)->call('save');

        $this->assertSame([$this->id('AX-1003'), $this->id('AX-1001')], app(HomeLayoutService::class)->layout()['featured']);
    }

    public function test_adding_a_product_appends_a_row_and_saves(): void
    {
        $new = $this->id('AX-1101');

        Livewire::test(HomePage::class)
            ->set('data.add_popular', $new)
            ->call('addProduct', 'popular')
            ->assertSet('data.add_popular', null)
            ->call('save');

        $this->assertSame($new, last(app(HomeLayoutService::class)->layout()['popular']));
    }

    public function test_adding_a_duplicate_shows_the_error(): void
    {
        Livewire::test(HomePage::class)
            ->set('data.add_featured', $this->id('AX-1001'))
            ->call('addProduct', 'featured')
            ->assertNotified('Продуктът вече е в списъка.');

        $this->assertCount(8, app(HomeLayoutService::class)->layout()['featured']);
    }

    public function test_the_thirteenth_item_is_refused(): void
    {
        $test = Livewire::test(HomePage::class);

        foreach (['AX-1013', 'AX-1014', 'AX-1015', 'AX-1016'] as $sku) {
            $test->set('data.add_featured', $this->id($sku))->call('addProduct', 'featured');
        }
        $this->assertCount(12, $test->get('data.featured'));

        $test->set('data.add_featured', $this->id('AX-1017'))
            ->call('addProduct', 'featured')
            ->assertNotified('Най-много 12 продукта в списък.');

        $this->assertCount(12, $test->get('data.featured'));
    }

    public function test_save_rejects_more_than_twelve_from_tampered_state(): void
    {
        $ids = Product::where('is_archived', false)->limit(13)->pluck('id')->all();

        Livewire::test(HomePage::class)
            ->set('data.featured', $this->rows($ids))
            ->call('save')
            ->assertNotified('Най-много 12 продукта в списък.');

        $this->assertCount(8, app(HomeLayoutService::class)->layout()['featured']);
        $this->assertSame(0, AuditLog::count());
    }

    public function test_archived_and_missing_products_are_flagged(): void
    {
        Product::whereKey($this->id('AX-1002'))->update(['is_archived' => true]);

        $test = Livewire::test(HomePage::class)->assertSee('AX-1002 · Архивиран: не се показва във витрината', false);

        $test->set('data.popular', $this->rows([999999]))->assertSee('Продуктът не съществува');
    }

    public function test_empty_list_shows_the_hint(): void
    {
        Livewire::test(HomePage::class)
            ->set('data.popular', [])
            ->assertSee('Списъкът е празен — секцията ще бъде без продукти.', false);
    }

    public function test_cancel_restores_the_stored_layout(): void
    {
        $test = Livewire::test(HomePage::class)->set('data.featured', []);

        $test->callAction('cancel');

        $this->assertCount(8, $test->get('data.featured'));
        $this->assertSame(0, AuditLog::count());
    }

    public function test_nothing_changes_before_saving(): void
    {
        $before = app(ContentCache::class)->version();

        Livewire::test(HomePage::class)->set('data.featured', []);

        $this->assertCount(8, app(HomeLayoutService::class)->layout()['featured']);
        $this->assertSame($before, app(ContentCache::class)->version());
    }

    public function test_unchanged_save_still_confirms_without_writing(): void
    {
        Livewire::test(HomePage::class)->call('save')->assertNotified('Подредбата е запазена.');

        $this->assertSame(0, AuditLog::count());
    }
}
