<?php

namespace Tests\Feature\Catalog;

use App\Models\Admin;
use App\Models\Category;
use App\Models\CategoryGroup;
use App\Models\Product;
use App\Models\SlugRedirect;
use App\Services\Catalog\CatalogCache;
use App\Services\Catalog\CategoryWriter;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class CatalogCacheTest extends TestCase
{
    use SeedsDemoCatalog;

    private function queries(callable $fn): int
    {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $fn();

        return count(DB::getQueryLog());
    }

    public function test_the_second_identical_request_performs_no_queries(): void
    {
        $first = $this->getJson('/api/products?category=laptopi&brand[]=hp');
        $queries = $this->queries(fn () => $second = $this->getJson('/api/products?category=laptopi&brand[]=hp'));

        $this->assertSame(0, $queries);
        $this->assertSame($first->getContent(), $this->getJson('/api/products?category=laptopi&brand[]=hp')->getContent());
        $this->assertGreaterThan(0, $this->queries(fn () => $this->getJson('/api/products?category=laptopi&brand[]=acer')));
    }

    public function test_every_catalog_endpoint_is_cached_with_public_cache_control(): void
    {
        $slug = Product::where('sku', 'AX-1001')->value('slug');

        foreach (['/api/menu', '/api/categories/laptopi', '/api/products', "/api/products/$slug", '/api/products/recommended', '/api/packs'] as $url) {
            $response = $this->getJson($url)->assertOk();
            $this->assertSame('max-age=60, public', $response->headers->get('Cache-Control'), $url);
            $this->assertSame(0, $this->queries(fn () => $this->getJson($url)->assertOk()), "$url hit the database");
        }
    }

    public function test_the_order_of_query_parameters_does_not_matter(): void
    {
        $this->getJson('/api/products?brand[]=hp&availability[]=in_stock&sort=price_asc');

        $this->assertSame(0, $this->queries(fn () => $this->getJson('/api/products?sort=price_asc&availability[]=in_stock&brand[]=hp')));
    }

    public function test_not_found_with_a_redirect_hint_is_cached_with_its_status_but_plain_404_and_422_are_not(): void
    {
        $category = Category::where('slug', 'laptopi')->first();
        $category->update(['name' => 'Преносими компютри']);

        $newSlug = $category->fresh()->slug;

        $this->getJson('/api/categories/laptopi')->assertNotFound();
        $this->assertSame(0, $this->queries(fn () => $this->getJson('/api/categories/laptopi')->assertNotFound()->assertJsonPath('redirect.slug', $newSlug)));

        $this->getJson('/api/categories/nqma')->assertNotFound();
        $this->assertGreaterThan(0, $this->queries(fn () => $this->getJson('/api/categories/nqma')->assertNotFound()));

        $invalid = $this->getJson('/api/products?availability=x')->assertUnprocessable();
        $this->assertStringNotContainsString('public', (string) $invalid->headers->get('Cache-Control'));
        $this->assertStringNotContainsString('public', (string) $this->getJson('/api/categories/nqma')->headers->get('Cache-Control'));
    }

    public function test_changing_a_price_is_visible_on_the_next_request(): void
    {
        $slug = Product::where('sku', 'AX-1002')->value('slug');
        $before = $this->getJson("/api/products/$slug")->json('price.selling.ex_vat');
        $this->getJson('/api/products?category=laptopi');

        Product::where('sku', 'AX-1002')->first()->update(['price_cents' => $before + 5000]);

        $this->assertSame($before + 5000, $this->getJson("/api/products/$slug")->json('price.selling.ex_vat'));
        $listed = collect($this->getJson('/api/products?category=laptopi')->json('data'))->firstWhere('sku', 'AX-1002');
        $this->assertSame($before + 5000, $listed['price']['selling']['ex_vat']);
    }

    public function test_archiving_a_category_removes_its_products_from_the_next_listing(): void
    {
        $this->assertSame(34, $this->getJson('/api/products?per_page=48')->json('meta.total'));
        $this->assertCount(12, $this->getJson('/api/menu')->json('categories'));

        Category::where('slug', 'laptopi')->first()->update(['is_archived' => true]);

        $this->assertSame(25, $this->getJson('/api/products?per_page=48')->json('meta.total'));
        $this->assertCount(11, $this->getJson('/api/menu')->json('categories'));
        $this->getJson('/api/categories/laptopi')->assertNotFound();
    }

    public function test_slug_redirects_and_complement_changes_bump_the_version(): void
    {
        $cache = app(CatalogCache::class);
        $v = $cache->version();

        SlugRedirect::create(['entity_type' => 'product', 'old_slug' => 'staro', 'entity_id' => 1]);
        $this->assertGreaterThan($v, $v = $cache->version());

        $writer = app(CategoryWriter::class);
        $admin = Admin::factory()->create();
        $group = CategoryGroup::factory()->create();
        $other = Category::factory()->create();
        $data = ['name' => 'Тестова', 'category_group_id' => $group->id, 'kind' => 'listing', 'description' => 'д'];
        $category = $writer->save($data, null, $admin);
        $v = $cache->version();

        $writer->save($data + ['complements' => [$other->id]], $category, $admin);
        $this->assertGreaterThan($v, $cache->version());
    }

    public function test_the_daily_bump_is_scheduled_at_sofia_midnight_and_activates_promotions(): void
    {
        $event = collect(app(Schedule::class)->events())->first(fn ($e) => $e->description === 'catalog-cache-bump');
        $this->assertNotNull($event);
        $this->assertSame('0 0 * * *', $event->expression);
        $this->assertSame('Europe/Sofia', (string) $event->timezone);

        Product::factory()->percentDiscount(1000, '2026-06-10', '2026-06-30')->create(['price_cents' => 20000]);

        $this->travelTo('2026-06-09 20:30:00'); // 23:30 in Sofia
        $before = $this->getJson('/api/products?promo=1')->json('meta.total');

        $this->travelTo('2026-06-09 21:30:00'); // 00:30 on the 10th in Sofia
        $version = app(CatalogCache::class)->version();
        $event->run(app());

        $this->assertGreaterThan($version, app(CatalogCache::class)->version());
        $this->assertSame($before + 1, $this->getJson('/api/products?promo=1')->json('meta.total'));
    }

    public function test_the_current_day_is_part_of_the_key_as_a_second_safety_net(): void
    {
        Product::factory()->percentDiscount(1000, '2026-06-10')->create(['price_cents' => 20000]);

        $this->travelTo('2026-06-09 20:30:00');
        $before = $this->getJson('/api/products?promo=1')->json('meta.total');

        $this->travelTo('2026-06-09 21:30:00');
        Cache::increment('unrelated'); // no version bump at all
        $this->assertSame($before + 1, $this->getJson('/api/products?promo=1')->json('meta.total'));
    }

    public function test_cache_keys_ignore_parameter_order_and_include_the_version(): void
    {
        $cache = app(CatalogCache::class);

        $this->assertSame($cache->key('x', ['a' => 1, 'b' => [2, 3]]), $cache->key('x', ['b' => [2, 3], 'a' => 1]));
        $this->assertNotSame($cache->key('x', ['a' => 1]), $cache->key('x', ['a' => 2]));

        $key = $cache->key('x', ['a' => 1]);
        $cache->bump();
        $this->assertNotSame($key, $cache->key('x', ['a' => 1]));
    }
}
