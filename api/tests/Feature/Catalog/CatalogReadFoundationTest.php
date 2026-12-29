<?php

namespace Tests\Feature\Catalog;

use App\Http\Resources\ProductCardResource;
use App\Models\Category;
use App\Models\Product;
use App\Services\Catalog\CardLoader;
use App\Services\Catalog\SellingPriceSql;
use App\Support\SofiaDate;
use Illuminate\Support\Facades\DB;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class CatalogReadFoundationTest extends TestCase
{
    use SeedsDemoCatalog;

    public function test_visible_scope_returns_the_whole_seeded_catalog(): void
    {
        $this->assertSame(34, Product::query()->visible()->count());
    }

    public function test_visible_scope_excludes_archived_products_and_categories(): void
    {
        $laptops = Category::where('slug', 'laptopi')->first();
        Product::where('sku', 'AX-1001')->update(['is_archived' => true]);
        $this->assertSame(33, Product::visible()->count());

        $laptops->update(['is_archived' => true]);
        $this->assertSame(33 - 8, Product::visible()->count());
        $this->assertFalse(Product::visible()->where('sku', 'AX-1002')->exists());
    }

    public function test_page_kind_category_products_are_not_visible(): void
    {
        $page = Category::where('slug', 'uslugi-i-poddrazhka')->first();
        $product = Product::factory()->create(['category_id' => $page->id]);

        $this->assertFalse(Product::visible()->whereKey($product->id)->exists());
    }

    public function test_sql_selling_price_equals_the_php_calculator_for_every_product(): void
    {
        foreach (['2020-01-01', SofiaDate::today(), '2099-01-01'] as $today) {
            $sql = SellingPriceSql::expression();
            $rows = DB::table('products')->selectRaw("products.id, $sql as selling", SellingPriceSql::bindings($today))->pluck('selling', 'id');

            foreach (Product::all() as $product) {
                $this->assertSame($product->price($today)->selling, (int) $rows[$product->id], "{$product->sku} on $today");
            }
        }
    }

    public function test_sql_selling_price_around_a_discount_window_and_rounding(): void
    {
        $percent = Product::factory()->percentDiscount(1500, '2026-06-10', '2026-06-20')->create(['price_cents' => 999]);
        $amount = Product::factory()->amountDiscount(5000, '2026-06-10', '2026-06-20')->create(['price_cents' => 3000]);

        foreach ([
            '2026-06-09' => [999, 3000],   // before: scheduled
            '2026-06-10' => [849, 0],      // first day inclusive; 999 × 15 % = 149.85 → 150
            '2026-06-20' => [849, 0],      // last day inclusive; the amount is capped at the price
            '2026-06-21' => [999, 3000],   // after: expired
        ] as $today => [$expectPercent, $expectAmount]) {
            $rows = DB::table('products')->whereIn('id', [$percent->id, $amount->id])
                ->selectRaw('id, '.SellingPriceSql::expression().' as selling', SellingPriceSql::bindings($today))
                ->pluck('selling', 'id');

            $this->assertSame($expectPercent, (int) $rows[$percent->id], "percent on $today");
            $this->assertSame($expectAmount, (int) $rows[$amount->id], "amount on $today");
            $this->assertSame($expectPercent, $percent->price($today)->selling);
            $this->assertSame($expectAmount, $amount->price($today)->selling);
        }
    }

    public function test_card_for_a_promo_product(): void
    {
        $ids = Product::where('sku', 'AX-1009')->pluck('id');
        $card = (new ProductCardResource((new CardLoader)->load($ids)->first()))->resolve();

        $this->assertSame('AX-1009', $card['sku']);
        $this->assertSame(['ex_vat' => 11815, 'inc_vat' => 14178], $card['price']['selling']);
        $this->assertSame(['ex_vat' => 13900, 'inc_vat' => 16680], $card['price']['regular']);
        $this->assertTrue($card['price']['promo']);
        $this->assertSame('−15%', $card['price']['badge']);
        $this->assertSame(['name' => 'Dell', 'slug' => 'dell'], $card['brand']);
        $this->assertSame(['name' => 'Периферия и аксесоари', 'slug' => 'periferiya-i-aksesoari'], $card['category']);
        $this->assertFalse($card['has_options']);
        $this->assertSame(['alt', 'thumb', 'card', 'full', 'width', 'height'], array_keys($card['image']));
        $this->assertStringStartsWith('/storage/products/', $card['image']['card']);
        $this->assertStringEndsWith('-card.webp', $card['image']['card']);
        $this->assertSame(
            ['id', 'sku', 'slug', 'name', 'brand', 'category', 'short_spec', 'in_stock', 'price', 'has_options', 'image'],
            array_keys($card),
        );
    }

    public function test_card_for_a_product_without_promo_but_with_options(): void
    {
        $product = (new CardLoader)->load(Product::where('sku', 'AX-1001')->pluck('id'))->first();
        $card = (new ProductCardResource($product))->resolve();

        $this->assertNull($card['price']['regular']);
        $this->assertFalse($card['price']['promo']);
        $this->assertNull($card['price']['badge']);
        $this->assertTrue($card['has_options']);
        $this->assertStringContainsString(' · ', $card['short_spec']);
    }

    public function test_image_falls_back_to_the_original_and_is_null_without_images(): void
    {
        $bare = Product::factory()->create();
        $card = (new ProductCardResource((new CardLoader)->load([$bare->id])->first()))->resolve();
        $this->assertNull($card['image']);

        $withOriginal = Product::factory()->hasImages(1, ['path' => 'products/x/a.jpg', 'variants' => null])->create();
        $card = (new ProductCardResource((new CardLoader)->load([$withOriginal->id])->first()))->resolve();
        $this->assertSame('/storage/products/x/a.jpg', $card['image']['card']);
        $this->assertSame('/storage/products/x/a.jpg', $card['image']['thumb']);
    }

    public function test_card_loader_keeps_input_order_skips_missing_ids_and_uses_constant_queries(): void
    {
        $ids = Product::orderByDesc('id')->limit(12)->pluck('id')->all();

        DB::enableQueryLog();
        $loaded = (new CardLoader)->load([...$ids, 999999]);
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertSame($ids, $loaded->pluck('id')->all());
        $this->assertLessThanOrEqual(4, $count);
    }
}
