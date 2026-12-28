<?php

namespace Tests\Feature\Catalog;

use App\Events\CategoryArchived;
use App\Events\CategoryRestored;
use App\Events\ProductArchived;
use App\Events\ProductRestored;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\SlugRedirect;
use App\Services\Catalog\CatalogCacheVersion;
use App\Services\Catalog\SkuService;
use App\Services\Catalog\Slugger;
use App\Services\Catalog\SlugRedirector;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CatalogServicesTest extends TestCase
{
    use RefreshDatabase;

    public function test_unique_slug_appends_a_counter_on_collision(): void
    {
        $slugger = new Slugger;
        Category::factory()->create(['name' => 'Лаптопи', 'slug' => 'laptopi']);
        Category::factory()->create(['name' => 'Лаптопи 2', 'slug' => 'laptopi-2']);

        $this->assertSame('laptopi-3', $slugger->uniqueSlug('laptopi', Category::class));
        $this->assertSame('monitori', $slugger->uniqueSlug('monitori', Category::class));
        $own = Category::where('slug', 'laptopi')->value('id');
        $this->assertSame('laptopi', $slugger->uniqueSlug('laptopi', Category::class, $own));
    }

    public function test_a_new_category_without_slug_gets_one_and_collisions_get_a_suffix(): void
    {
        $a = Category::factory()->create(['name' => 'Мрежи', 'slug' => '']);
        $b = Category::factory()->create(['name' => 'мрежи!', 'slug' => '']);

        $this->assertSame('mrezhi', $a->slug);
        $this->assertSame('mrezhi-2', $b->slug);
    }

    public function test_a_seeded_slug_is_kept(): void
    {
        $c = Category::factory()->create(['name' => 'Периферия и аксесоари', 'slug' => 'periferiya-i-aksesoari']);

        $this->assertSame('periferiya-i-aksesoari', $c->fresh()->slug);
    }

    public function test_a_new_product_without_slug_gets_name_and_sku(): void
    {
        $p = Product::factory()->create(['name' => 'Lenovo ThinkPad E16 Gen 2 16"', 'sku' => 'AX-1001', 'slug' => '']);

        $this->assertSame('lenovo-thinkpad-e16-gen-2-16-ax-1001', $p->slug);
    }

    public function test_renaming_a_category_stores_a_redirect_and_resolve_follows_it(): void
    {
        $c = Category::factory()->create(['name' => 'Лаптопи', 'slug' => 'laptopi']);

        $c->update(['name' => 'Преносими компютри']);

        $this->assertSame('prenosimi-kompyutri', $c->fresh()->slug);
        $this->assertDatabaseHas('slug_redirects', ['entity_type' => 'category', 'old_slug' => 'laptopi', 'entity_id' => $c->id]);

        $r = app(SlugRedirector::class);
        $hit = $r->resolve('category', 'laptopi');
        $this->assertTrue($hit->redirected);
        $this->assertTrue($hit->model->is($c));
        $current = $r->resolve('category', 'prenosimi-kompyutri');
        $this->assertFalse($current->redirected);
        $this->assertNull($r->resolve('category', 'nothing'));
    }

    public function test_renaming_a_product_keeps_the_sku_part_and_redirects(): void
    {
        $p = Product::factory()->create(['name' => 'Стар модел', 'sku' => 'AX-1100', 'slug' => '']);
        $old = $p->slug;
        $this->assertSame('star-model-ax-1100', $old);

        $p->update(['name' => 'Нов модел']);

        $this->assertSame('nov-model-ax-1100', $p->fresh()->slug);
        $hit = app(SlugRedirector::class)->resolve('product', $old);
        $this->assertTrue($hit->redirected);
        $this->assertTrue($hit->model->is($p));
    }

    public function test_updating_other_fields_does_not_touch_slug_or_redirects(): void
    {
        $p = Product::factory()->create(['slug' => '']);
        $slug = $p->slug;

        $p->update(['price_cents' => 999]);

        $this->assertSame($slug, $p->fresh()->slug);
        $this->assertSame(0, SlugRedirect::count());
    }

    public function test_renaming_back_removes_the_redirect_and_a_new_entity_reclaiming_a_slug_does_too(): void
    {
        $c = Category::factory()->create(['name' => 'Лаптопи', 'slug' => 'laptopi']);
        $c->update(['name' => 'Преносими']);
        $this->assertSame(1, SlugRedirect::count());

        $c->update(['name' => 'Лаптопи']);
        $this->assertSame('laptopi', $c->fresh()->slug);
        $this->assertDatabaseMissing('slug_redirects', ['old_slug' => 'laptopi']);
        $this->assertDatabaseHas('slug_redirects', ['old_slug' => 'prenosimi']);

        // Another entity takes the slug "prenosimi": the stale redirect goes away.
        $other = Category::factory()->create(['name' => 'Преносими', 'slug' => '']);
        $this->assertSame('prenosimi', $other->slug);
        $this->assertDatabaseMissing('slug_redirects', ['old_slug' => 'prenosimi']);
        $this->assertFalse(app(SlugRedirector::class)->resolve('category', 'prenosimi')->redirected);
    }

    public function test_next_sku(): void
    {
        $sku = new SkuService;
        $this->assertSame('AX-2001', $sku->nextSku());

        Product::factory()->create(['sku' => 'AX-1115']);
        $this->assertSame('AX-2001', $sku->nextSku());

        Product::factory()->archived()->create(['sku' => 'AX-2005']);
        Product::factory()->create(['sku' => 'AX-1001-COPY']);
        Product::factory()->create(['sku' => 'ax-9']);
        $this->assertSame('AX-2006', $sku->nextSku());

        Product::factory()->create(['sku' => 'AX-3000']);
        $this->assertSame('AX-3001', $sku->nextSku());
    }

    public function test_copy_sku_and_exists_are_case_insensitive(): void
    {
        $sku = new SkuService;
        Product::factory()->create(['sku' => 'AX-1001']);

        $this->assertSame('AX-1001-COPY', $sku->copySku('AX-1001'));

        Product::factory()->create(['sku' => 'ax-1001-copy']);
        $this->assertSame('AX-1001-COPY-2', $sku->copySku('AX-1001'));

        Product::factory()->create(['sku' => 'AX-1001-COPY-2']);
        $this->assertSame('AX-1001-COPY-3', $sku->copySku(' AX-1001 '));

        $this->assertTrue($sku->exists('Ax-1001'));
        $this->assertFalse($sku->exists('AX-1001', Product::where('sku', 'AX-1001')->value('id')));
        $this->assertSame('x', $sku->normalize("  x \n"));
    }

    public function test_cache_version_starts_at_one_and_bumps(): void
    {
        Cache::flush();
        $v = app(CatalogCacheVersion::class);

        $this->assertSame(1, $v->current());
        $this->assertSame(2, $v->bump());
        $this->assertSame(3, $v->bump());
        $this->assertSame(3, $v->current());
    }

    public function test_saving_a_product_bumps_the_version_once_per_transaction(): void
    {
        Cache::flush();
        $v = app(CatalogCacheVersion::class);

        // Brand and category exist first (each save outside a transaction bumps on its own).
        $brand = Brand::factory()->create();
        $category = Category::factory()->create();
        $before = $v->current();

        DB::transaction(function () use ($brand, $category) {
            $p = Product::factory()->for($brand)->for($category)->withOptions()->withImage()->create();
            $p->update(['price_cents' => 123]);
            Brand::factory()->create();
        });

        $this->assertSame($before + 1, $v->current());

        Product::query()->first()->update(['price_cents' => 5]);
        $this->assertSame($before + 2, $v->current());
    }

    public function test_a_rolled_back_transaction_does_not_bump_and_does_not_stick(): void
    {
        Cache::flush();
        $v = app(CatalogCacheVersion::class);
        $brand = Brand::factory()->create();
        $category = Category::factory()->create();
        $before = $v->current();

        try {
            DB::transaction(function () use ($brand, $category) {
                Product::factory()->for($brand)->for($category)->create();
                throw new \RuntimeException('boom');
            });
        } catch (\RuntimeException) {
        }
        $this->assertSame($before, $v->current());

        // The pending flag was reset, so later writes still bump.
        Product::factory()->for($brand)->for($category)->create();
        $this->assertSame($before + 1, $v->current());
    }

    public function test_events_carry_their_model(): void
    {
        $p = Product::factory()->make();
        $c = Category::factory()->make();

        $this->assertSame($p, (new ProductArchived($p))->product);
        $this->assertSame($p, (new ProductRestored($p))->product);
        $this->assertSame($c, (new CategoryArchived($c))->category);
        $this->assertSame($c, (new CategoryRestored($c))->category);
    }
}
