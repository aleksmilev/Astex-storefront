<?php

namespace Tests\Feature\Catalog;

use App\Events\ProductArchived;
use App\Events\ProductRestored;
use App\Filament\Support\OptimisticLockGuard;
use App\Filament\Support\StaleRecordException;
use App\Jobs\GenerateImageVariants;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Brand;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\SlugRedirect;
use App\Services\Catalog\CatalogCacheVersion;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\ProductWriter;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\Support\MakesImages;
use Tests\TestCase;

class ProductWriterTest extends TestCase
{
    use MakesImages;
    use RefreshDatabase;

    private Admin $admin;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Queue::fake();
        $this->admin = Admin::factory()->create();
        $this->category = Category::factory()->create();
    }

    private function data(array $override = []): array
    {
        return array_replace([
            'name' => 'Нов лаптоп',
            'sku' => 'AX-5000',
            'brand' => 'Dell',
            'category_id' => $this->category->id,
            'description' => 'Описание',
            'warranty' => '',
            'in_stock' => true,
            'price_cents' => 10000,
            'discount' => ['on' => false],
            'images' => [],
            'options' => [],
            'spec_lines' => ['Intel Core i5', '', '16 GB'],
            'attribute_values' => [],
        ], $override);
    }

    private function writer(): ProductWriter
    {
        return app(ProductWriter::class);
    }

    private function stored(string $name = 'a'): string
    {
        $path = "products/test/$name.jpg";
        Storage::disk('public')->put($path, $this->imageBytes());

        return $path;
    }

    public function test_create_stores_everything_and_audits(): void
    {
        $product = $this->writer()->create($this->data([
            'options' => [['label' => 'RAM', 'choices' => [['label' => '16 GB', 'extra_cents' => 0], ['label' => '32 GB', 'extra_cents' => 7000]]]],
            'images' => [['path' => $this->stored(), 'alt' => ' Лаптоп ']],
            'discount' => ['on' => true, 'kind' => 'percent', 'value' => 1500, 'display' => 'percent'],
        ]), $this->admin);

        $this->assertSame('nov-laptop-ax-5000', $product->slug);
        $this->assertSame(['Intel Core i5', '16 GB'], $product->spec_lines);
        $this->assertNull($product->warranty);
        $this->assertSame('Dell', $product->brand->name);
        $this->assertSame(1500, $product->discount_value);
        $this->assertSame([1, 2], $product->optionGroups->first()->choices->pluck('position')->all());
        $this->assertSame('Лаптоп', $product->images->first()->alt);
        $this->assertSame([300, 200], [$product->images->first()->width, $product->images->first()->height]);
        Queue::assertPushed(GenerateImageVariants::class);

        $log = AuditLog::latest('id')->first();
        $this->assertSame(['create', 'product', 'Нов продукт: Нов лаптоп', $this->admin->id], [$log->action, $log->entity_type, $log->summary, $log->admin_id]);
    }

    public function test_an_existing_brand_is_reused_case_insensitively(): void
    {
        $brand = Brand::factory()->create(['name' => 'Dell']);

        $product = $this->writer()->create($this->data(['brand' => 'dell']), $this->admin);

        $this->assertSame($brand->id, $product->brand_id);
        $this->assertSame(1, Brand::count());
    }

    public function test_invalid_data_throws_with_field_and_tab_and_writes_nothing(): void
    {
        try {
            $this->writer()->create($this->data(['price_cents' => 0]), $this->admin);
            $this->fail('Expected a rule exception.');
        } catch (CatalogRuleException $e) {
            $this->assertSame(['price_cents', 'prices'], [$e->field(), $e->tab()]);
        }

        $this->assertSame(0, Product::count());
        $this->assertSame(0, Brand::count());
    }

    public function test_update_with_a_stale_token_throws_and_does_not_save(): void
    {
        $product = $this->writer()->create($this->data(), $this->admin);
        $token = OptimisticLockGuard::token($product);

        $product->touch(); // somebody else saved

        $this->expectException(StaleRecordException::class);

        try {
            $this->writer()->update($product, $this->data(['name' => 'Променено']), $token, $this->admin);
        } finally {
            $this->assertSame('Нов лаптоп', $product->fresh()->name);
        }
    }

    public function test_update_changes_the_slug_keeps_the_sku_and_audits_the_changes(): void
    {
        $product = $this->writer()->create($this->data(), $this->admin);

        $updated = $this->writer()->update($product, $this->data(['name' => 'Друго име', 'sku' => 'HACK-1', 'price_cents' => 12000]), OptimisticLockGuard::token($product), $this->admin);

        $this->assertSame('AX-5000', $updated->sku);
        $this->assertSame('drugo-ime-ax-5000', $updated->slug);
        $this->assertTrue(SlugRedirect::where('old_slug', 'nov-laptop-ax-5000')->where('entity_id', $product->id)->exists());

        $log = AuditLog::latest('id')->first();
        $this->assertSame('Редактиран продукт: Друго име', $log->summary);
        $this->assertEquals(['from' => 'Нов лаптоп', 'to' => 'Друго име'], $log->changes['name']);
        $this->assertEquals(['from' => 10000, 'to' => 12000], $log->changes['price_cents']);
        $this->assertArrayNotHasKey('sku', $log->changes);
    }

    public function test_saving_without_changes_writes_and_audits_nothing(): void
    {
        $product = Product::factory()->withOptions()->withImage()->create();
        $before = $product->fresh();
        $audits = AuditLog::count();

        $saved = $this->writer()->update($product, $this->writer()->formData($product), OptimisticLockGuard::token($product), $this->admin);

        $this->assertSame(OptimisticLockGuard::token($before), OptimisticLockGuard::token($saved));
        $this->assertSame($audits, AuditLog::count());
    }

    public function test_option_and_image_ids_stay_stable_and_children_changes_move_the_lock_token(): void
    {
        $product = Product::factory()->withOptions()->create();
        $data = $this->writer()->formData($product);
        $groupIds = array_column($data['options'], 'id');
        $oldToken = OptimisticLockGuard::token($product);

        $data['options'][0]['choices'][1]['extra_cents'] = 9000;
        $saved = $this->writer()->update($product, $data, $oldToken, $this->admin);

        $this->assertSame($groupIds, $saved->optionGroups->pluck('id')->all());
        $this->assertSame(9000, $saved->optionGroups->first()->choices[1]->extra_cents);
        $this->assertNotSame($oldToken, OptimisticLockGuard::token($saved));
        $this->assertSame('променени', AuditLog::latest('id')->first()->changes['options']['to']);
    }

    public function test_images_are_synced_in_order_and_removed_rows_disappear(): void
    {
        $product = $this->writer()->create($this->data(['images' => [['path' => $this->stored('a'), 'alt' => 'A'], ['path' => $this->stored('b'), 'alt' => 'B']]]), $this->admin);
        $data = $this->writer()->formData($product);
        $data['images'] = array_reverse($data['images']);

        $saved = $this->writer()->update($product, $data, OptimisticLockGuard::token($product), $this->admin);
        $this->assertSame(['B', 'A'], $saved->images->pluck('alt')->all());
        $this->assertSame([0, 1], $saved->images->pluck('position')->all());

        $data = $this->writer()->formData($saved);
        array_shift($data['images']);
        $saved = $this->writer()->update($saved, $data, OptimisticLockGuard::token($saved), $this->admin);

        $this->assertSame(1, ProductImage::where('product_id', $product->id)->count());
    }

    public function test_attributes_of_other_categories_are_dropped_and_values_keep_their_shape(): void
    {
        CategoryAttribute::factory()->create(['category_id' => $this->category->id, 'key' => 'ram', 'label' => 'RAM', 'type' => 'number']);
        CategoryAttribute::factory()->create(['category_id' => $this->category->id, 'key' => 'cpu', 'label' => 'CPU', 'type' => 'enum']);

        $product = $this->writer()->create($this->data(['attribute_values' => [
            'ram' => '16', 'cpu' => ['value' => 'Core i5', 'display' => 'Intel Core i5'], 'foreign' => 'x',
        ]]), $this->admin);

        $this->assertEquals(['ram' => 16, 'cpu' => ['value' => 'Core i5', 'display' => 'Intel Core i5']], $product->attribute_values);

        $other = Category::factory()->create();
        $data = $this->writer()->formData($product);
        $data['category_id'] = $other->id;
        $moved = $this->writer()->update($product, $data, OptimisticLockGuard::token($product), $this->admin);

        $this->assertSame([], $moved->attribute_values);
    }

    public function test_turning_the_discount_off_clears_kind_and_value_but_keeps_the_display(): void
    {
        $product = Product::factory()->percentDiscount(1500)->create(['discount_display' => 'amount']);
        $data = $this->writer()->formData($product);
        $data['discount']['on'] = false;

        $saved = $this->writer()->update($product, $data, OptimisticLockGuard::token($product), $this->admin);

        $this->assertNull($saved->discount_kind);
        $this->assertSame(0, $saved->discount_value);
        $this->assertSame('amount', $saved->discount_display->value);
    }

    public function test_duplicate_data_and_the_duplicate_audit(): void
    {
        $product = Product::factory()->withOptions()->withImage()->percentDiscount(1500)->archived()->create(['sku' => 'AX-1234', 'name' => 'Оригинал']);

        $data = $this->writer()->duplicateData($product);

        $this->assertSame('Оригинал (копие)', $data['name']);
        $this->assertSame('AX-1234-COPY', $data['sku']);
        $this->assertFalse($data['is_archived']);
        $this->assertSame(1500, $data['discount']['value']);
        $this->assertCount(2, $data['options']);
        $this->assertArrayNotHasKey('id', $data['options'][0]);
        $this->assertArrayNotHasKey('id', $data['images'][0]);
        $this->assertSame(0, Product::where('sku', 'AX-1234-COPY')->count());

        $copy = $this->writer()->create($data, $this->admin, duplicated: true);

        $this->assertNotSame($product->slug, $copy->slug);
        $this->assertFalse($copy->is_archived);
        $this->assertSame($product->images->first()->path, $copy->images->first()->path);
        $this->assertSame(['duplicate', 'Дублиран продукт: Оригинал (копие)'], [AuditLog::latest('id')->first()->action, AuditLog::latest('id')->first()->summary]);
    }

    public function test_archive_and_restore_fire_events_and_audit_once(): void
    {
        Event::fake([ProductArchived::class, ProductRestored::class]);
        $product = Product::factory()->create(['name' => 'Спрян']);

        $this->writer()->archive($product, $this->admin);
        $this->writer()->archive($product, $this->admin); // already archived: no-op

        $this->assertTrue($product->fresh()->is_archived);
        Event::assertDispatchedTimes(ProductArchived::class, 1);
        $this->assertSame(1, AuditLog::where('summary', 'Архивиран продукт: Спрян')->where('action', 'archive')->count());

        $this->writer()->restore($product, $this->admin);

        $this->assertFalse($product->fresh()->is_archived);
        Event::assertDispatchedTimes(ProductRestored::class, 1);
        $this->assertSame(1, AuditLog::where('summary', 'Възстановен продукт: Спрян')->where('action', 'restore')->count());
    }

    public function test_a_write_bumps_the_catalog_cache_version(): void
    {
        $before = app(CatalogCacheVersion::class)->current();

        $this->writer()->create($this->data(), $this->admin);

        $this->assertGreaterThan($before, app(CatalogCacheVersion::class)->current());
    }

    public function test_a_seeded_product_round_trips_without_changes(): void
    {
        $this->seed(CatalogSeeder::class);
        $product = Product::where('sku', 'AX-1001')->firstOrFail();
        $audits = AuditLog::count();
        $token = OptimisticLockGuard::token($product);

        $saved = $this->writer()->update($product, $this->writer()->formData($product), $token, $this->admin);

        $this->assertSame($token, OptimisticLockGuard::token($saved));
        $this->assertSame($audits, AuditLog::count());
        $this->assertNotEmpty($saved->attribute_values);
    }
}
