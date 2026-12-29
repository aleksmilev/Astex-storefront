<?php

namespace Tests\Feature\Content;

use App\Models\Admin;
use App\Models\Category;
use App\Models\HomeProductListItem;
use App\Models\Product;
use App\Services\Content\HomeLayoutService;
use Database\Seeders\HomeLayoutSeeder;
use Illuminate\Support\Facades\Cache;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class HomeApiTest extends TestCase
{
    use SeedsDemoCatalog;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seed(HomeLayoutSeeder::class);
    }

    private function skus(string $list): array
    {
        return array_column($this->getJson('/api/home')->assertOk()->json($list), 'sku');
    }

    public function test_default_payload(): void
    {
        $r = $this->getJson('/api/home')->assertOk();

        $r->assertHeader('Cache-Control', 'max-age=60, public');
        $this->assertSame(
            [['key' => 'hero', 'visible' => true], ['key' => 'strip', 'visible' => true], ['key' => 'top', 'visible' => true], ['key' => 'info', 'visible' => true], ['key' => 'packs', 'visible' => true], ['key' => 'promo', 'visible' => true], ['key' => 'how', 'visible' => true]],
            $r->json('sections'),
        );
        $this->assertSame(array_map(fn ($n) => "AX-$n", range(1001, 1008)), $this->skus('featured'));
        $this->assertSame(array_map(fn ($n) => "AX-$n", range(1009, 1012)), $this->skus('popular'));
        $this->assertCount(3, $r->json('packs'));
        $this->assertSame(['id', 'title', 'seats', 'image', 'items', 'note', 'cta_label'], array_keys($r->json('packs.0')));
        // Same Card shape as /api/products.
        $this->assertArrayHasKey('price', $r->json('featured.0'));
        $this->assertArrayHasKey('slug', $r->json('featured.0'));
    }

    public function test_a_hidden_section_is_flagged_and_its_data_left_out(): void
    {
        $layout = app(HomeLayoutService::class)->layout();
        app(HomeLayoutService::class)->save(array_column($layout['sections'], 'key'), ['top', 'packs'], $layout['featured'], $layout['popular'], Admin::factory()->create());

        $r = $this->getJson('/api/home')->assertOk();

        $this->assertFalse($r->json('sections.2.visible'));
        $this->assertSame([], $r->json('featured'));
        $this->assertSame([], $r->json('packs'));
        $this->assertCount(4, $r->json('popular'));
    }

    public function test_list_order_is_kept(): void
    {
        $ids = Product::whereIn('sku', ['AX-1005', 'AX-1001', 'AX-1003'])->pluck('id', 'sku');
        $layout = app(HomeLayoutService::class)->layout();
        app(HomeLayoutService::class)->save(array_column($layout['sections'], 'key'), [], [$ids['AX-1005'], $ids['AX-1001'], $ids['AX-1003']], [], Admin::factory()->create());

        $this->assertSame(['AX-1005', 'AX-1001', 'AX-1003'], $this->skus('featured'));
    }

    public function test_archived_products_are_excluded_when_archived_behind_the_observer(): void
    {
        $id = Product::where('sku', 'AX-1002')->value('id');
        Product::whereKey($id)->update(['is_archived' => true]); // query update: no model events, the row stays in the list

        $this->assertNotContains('AX-1002', $this->skus('featured'));
        $this->assertCount(7, $this->skus('featured'));
        $this->assertTrue(HomeProductListItem::where('product_id', $id)->exists());
    }

    public function test_product_in_an_archived_category_is_excluded_but_stays_in_the_list(): void
    {
        $product = Product::where('sku', 'AX-1001')->first();
        $category = Category::find($product->category_id);
        $category->update(['is_archived' => true]);

        $this->assertNotContains('AX-1001', $this->skus('featured'));
        $this->assertContains($product->id, app(HomeLayoutService::class)->layout()['featured']);
    }

    public function test_cache_follows_content_and_catalog_versions(): void
    {
        $this->assertCount(8, $this->skus('featured'));
        $admin = Admin::factory()->create();

        // Content bump: a list change shows at once.
        $layout = app(HomeLayoutService::class)->layout();
        app(HomeLayoutService::class)->save(array_column($layout['sections'], 'key'), [], array_slice($layout['featured'], 0, 2), $layout['popular'], $admin);
        $this->assertCount(2, $this->skus('featured'));

        // Catalog bump: a price change shows at once.
        $before = $this->getJson('/api/home')->json('featured.0.price');
        $product = Product::where('sku', 'AX-1001')->first();
        $product->update(['price_cents' => $product->price_cents + 10000]);

        $after = $this->getJson('/api/home')->json('featured.0.price');
        $this->assertNotEquals($before, $after);
    }
}
