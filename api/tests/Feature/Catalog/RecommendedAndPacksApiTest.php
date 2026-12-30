<?php

namespace Tests\Feature\Catalog;

use App\Models\Pack;
use App\Models\Product;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class RecommendedAndPacksApiTest extends TestCase
{
    use SeedsDemoCatalog;

    /** @return list<int> */
    private function recommended(string $query = ''): array
    {
        return array_column($this->getJson("/api/products/recommended$query")->assertOk()->json('data'), 'id');
    }

    public function test_recommended_returns_the_first_four_in_stock_products(): void
    {
        $expected = Product::visible()->inStock()->orderBy('products.id')->limit(4)->pluck('products.id')->all();

        $this->assertSame($expected, $this->recommended());
        $this->assertCount(4, $expected);
    }

    public function test_recommended_honours_the_exclude_list(): void
    {
        $all = Product::visible()->inStock()->orderBy('products.id')->pluck('products.id')->all();

        $ids = $this->recommended('?exclude[]=1&exclude[]=9');

        $this->assertSame(array_slice(array_values(array_diff($all, [1, 9])), 0, 4), $ids);
        $this->assertNotContains(1, $ids);
    }

    public function test_recommended_skips_out_of_stock_and_archived_products(): void
    {
        Product::where('sku', 'AX-1001')->update(['in_stock' => false]);
        Product::where('sku', 'AX-1002')->update(['is_archived' => true]);

        $skus = array_column($this->getJson('/api/products/recommended')->json('data'), 'sku');

        $this->assertNotContains('AX-1001', $skus);
        $this->assertNotContains('AX-1002', $skus);
        $this->assertCount(4, $skus);
    }

    public function test_recommended_ignores_junk_excludes(): void
    {
        $expected = $this->recommended();

        $this->assertSame($expected, $this->recommended('?exclude[]=abc&exclude[]=-1&exclude[]=1.5&exclude[][]=1'));
        $this->assertSame($this->recommended('?exclude[]=1'), $this->recommended('?exclude=1')); // a single value counts as one id
        $this->assertSame(4, count($this->recommended('?exclude[]=1')));
    }

    public function test_recommended_caps_the_exclude_list_at_100_ids(): void
    {
        $query = '?'.implode('&', array_map(fn ($i) => "exclude[]=$i", range(1, 150)));

        $this->assertLessThanOrEqual(4, count($this->recommended($query)));
    }

    public function test_recommended_returns_cards(): void
    {
        $card = $this->getJson('/api/products/recommended')->json('data.0');

        $this->assertSame(['id', 'sku', 'slug', 'name', 'brand', 'category', 'short_spec', 'in_stock', 'price', 'has_options', 'image'], array_keys($card));
    }

    public function test_packs_are_listed_in_order_with_the_exact_field_set(): void
    {
        $packs = $this->getJson('/api/packs')->assertOk()->json('data');

        $this->assertSame(['Старт', 'Екип', 'Офис'], array_column($packs, 'title'));
        $this->assertSame(['id', 'title', 'seats', 'image', 'items', 'note', 'cta_label'], array_keys($packs[0]));
        $this->assertSame('5 работни места', $packs[0]['seats']);
        $this->assertSame('Цена според избраната конфигурация', $packs[0]['note']);
        $this->assertSame('Поискай оферта за пакета', $packs[0]['cta_label']);
        $this->assertCount(5, $packs[0]['items']);
        $this->assertSame(['url', 'card', 'alt'], array_keys($packs[0]['image']));
        $this->assertStringEndsWith('-full.webp', $packs[0]['image']['url']);
    }

    public function test_hidden_packs_are_excluded_and_position_decides_the_order(): void
    {
        Pack::where('title', 'Екип')->update(['is_hidden' => true]);
        Pack::where('title', 'Офис')->update(['position' => 0]);

        $this->assertSame(['Офис', 'Старт'], array_column($this->getJson('/api/packs')->json('data'), 'title'));
    }

    public function test_pack_without_an_image_has_a_null_image(): void
    {
        Pack::where('title', 'Старт')->update(['image_path' => null, 'image_variants' => null]);

        $this->assertNull($this->getJson('/api/packs')->json('data.0.image'));
    }
}
