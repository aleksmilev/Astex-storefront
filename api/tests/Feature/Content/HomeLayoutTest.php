<?php

namespace Tests\Feature\Content;

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\HomeProductListItem;
use App\Models\Product;
use App\Services\Catalog\CatalogCacheVersion;
use App\Services\Content\ContentCache;
use App\Services\Content\HomeLayoutService;
use Database\Seeders\HomeLayoutSeeder;
use Illuminate\Validation\ValidationException;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class HomeLayoutTest extends TestCase
{
    use SeedsDemoCatalog;

    private HomeLayoutService $home;

    private Admin $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(HomeLayoutSeeder::class);
        $this->home = app(HomeLayoutService::class);
        $this->admin = Admin::factory()->create();
    }

    private function id(string $sku): int
    {
        return Product::where('sku', $sku)->value('id');
    }

    private function keys(): array
    {
        return array_column($this->home->layout()['sections'], 'key');
    }

    public function test_seeded_defaults(): void
    {
        $layout = $this->home->layout();

        $this->assertSame(['hero', 'strip', 'top', 'info', 'packs', 'promo', 'how'], array_column($layout['sections'], 'key'));
        $this->assertSame(['Основен банер', 'Предимства', 'Топ продукти за офиса', 'Информационни блокове', 'Готови пакети', 'Промоции', 'Как работим с фирми'], array_column($layout['sections'], 'label'));
        $this->assertSame([true], array_values(array_unique(array_column($layout['sections'], 'visible'))));
        $this->assertSame(array_map(fn ($n) => $this->id("AX-$n"), range(1001, 1008)), $layout['featured']);
        $this->assertSame(array_map(fn ($n) => $this->id("AX-$n"), range(1009, 1012)), $layout['popular']);
    }

    public function test_seeder_is_idempotent_and_keeps_admin_changes(): void
    {
        $this->home->save(['how', 'hero', 'strip', 'top', 'info', 'packs', 'promo'], [], [$this->id('AX-1002')], [], $this->admin);

        $this->seed(HomeLayoutSeeder::class);

        $layout = $this->home->layout();
        $this->assertSame('how', $layout['sections'][0]['key']);
        $this->assertSame([$this->id('AX-1002')], $layout['featured']);
        $this->assertSame([], $layout['popular']);
    }

    public function test_save_reorders_hides_and_replaces_lists(): void
    {
        $before = app(ContentCache::class)->version();
        $featured = [$this->id('AX-1005'), $this->id('AX-1001')];

        $changed = $this->home->save(['strip', 'hero', 'top', 'info', 'packs', 'promo', 'how'], ['promo'], $featured, [], $this->admin);

        $this->assertTrue($changed);
        $layout = $this->home->layout();
        $this->assertSame(['strip', 'hero', 'top', 'info', 'packs', 'promo', 'how'], array_column($layout['sections'], 'key'));
        $this->assertSame(['promo'], array_column(array_filter($layout['sections'], fn ($s) => ! $s['visible']), 'key'));
        $this->assertSame($featured, $layout['featured']);
        $this->assertSame([], $layout['popular']);
        $this->assertSame($before + 1, app(ContentCache::class)->version());

        $log = AuditLog::sole();
        $this->assertSame(['update', 'home', 'Редактирана начална страница'], [$log->action, $log->entity_type, $log->summary]);
    }

    public function test_unchanged_save_writes_nothing(): void
    {
        $layout = $this->home->layout();
        $before = app(ContentCache::class)->version();

        $changed = $this->home->save(array_column($layout['sections'], 'key'), [], $layout['featured'], $layout['popular'], $this->admin);

        $this->assertFalse($changed);
        $this->assertSame(0, AuditLog::count());
        $this->assertSame($before, app(ContentCache::class)->version());
    }

    public function test_more_than_twelve_is_rejected(): void
    {
        $ids = Product::where('is_archived', false)->limit(13)->pluck('id')->all();

        try {
            $this->home->save($this->keys(), [], $ids, [], $this->admin);
            $this->fail();
        } catch (ValidationException $e) {
            $this->assertSame(['featured' => ['Най-много 12 продукта в списък.']], $e->errors());
        }

        $this->assertCount(8, $this->home->layout()['featured']);
    }

    public function test_exactly_twelve_is_accepted(): void
    {
        $ids = Product::where('is_archived', false)->limit(12)->pluck('id')->all();

        $this->assertTrue($this->home->save($this->keys(), [], $ids, [], $this->admin));
    }

    public function test_duplicates_are_rejected(): void
    {
        $id = $this->id('AX-1001');

        try {
            $this->home->save($this->keys(), [], [], [$id, $id], $this->admin);
            $this->fail();
        } catch (ValidationException $e) {
            $this->assertSame(['popular' => ['Продуктът вече е в списъка.']], $e->errors());
        }
    }

    public function test_adding_an_archived_or_missing_product_is_rejected_but_existing_archived_may_stay(): void
    {
        $archived = Product::factory()->create(['is_archived' => true]);

        try {
            $this->home->save($this->keys(), [], [...$this->home->layout()['featured'], $archived->id], [], $this->admin);
            $this->fail();
        } catch (ValidationException $e) {
            $this->assertSame(['featured' => ['Архивиран продукт не може да се добавя в списъка.']], $e->errors());
        }

        try {
            $this->home->save($this->keys(), [], [999999], [], $this->admin);
            $this->fail();
        } catch (ValidationException $e) {
            $this->assertSame(['featured' => ['Продуктът не съществува.']], $e->errors());
        }

        // An archived entry already in the list (inserted behind the observer's back) is kept on a later save.
        HomeProductListItem::create(['list' => 'featured', 'product_id' => $archived->id, 'position' => 9]);
        $featured = $this->home->layout()['featured'];

        $this->assertTrue($this->home->save(array_reverse($this->keys()), [], $featured, [], $this->admin));
        $this->assertContains($archived->id, $this->home->layout()['featured']);
    }

    public function test_sections_must_be_a_permutation(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        $this->home->save(['hero', 'strip'], [], [], [], $this->admin);
    }

    public function test_archiving_a_product_removes_it_from_both_lists_and_bumps_the_version(): void
    {
        $product = Product::where('sku', 'AX-1003')->first();
        HomeProductListItem::create(['list' => 'popular', 'product_id' => $product->id, 'position' => 5]);
        $content = app(ContentCache::class)->version();
        $catalog = app(CatalogCacheVersion::class)->current();

        $product->update(['is_archived' => true]);

        $layout = $this->home->layout();
        $this->assertNotContains($product->id, $layout['featured']);
        $this->assertNotContains($product->id, $layout['popular']);
        $this->assertGreaterThan($content, app(ContentCache::class)->version());
        $this->assertGreaterThan($catalog, app(CatalogCacheVersion::class)->current());
        // The gap in the featured order is closed.
        $this->assertSame([1, 2, 3, 4, 5, 6, 7], HomeProductListItem::where('list', 'featured')->orderBy('position')->pluck('position')->all());
    }

    public function test_other_updates_leave_the_lists_alone(): void
    {
        $product = Product::where('sku', 'AX-1003')->first();
        $before = app(ContentCache::class)->version();

        $product->update(['name' => 'Друго име']);

        $this->assertContains($product->id, $this->home->layout()['featured']);
        $this->assertSame($before, app(ContentCache::class)->version());
    }
}
