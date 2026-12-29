<?php

namespace Tests\Feature\Catalog;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Services\Catalog\SearchService;
use Illuminate\Support\Facades\DB;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class ProductSearchApiTest extends TestCase
{
    use SeedsDemoCatalog;

    /** @return list<string> */
    private function search(string $q, string $extra = ''): array
    {
        return array_column($this->getJson('/api/products?q='.urlencode($q)."&per_page=48$extra")->assertOk()->json('data'), 'sku');
    }

    public function test_every_word_must_match(): void
    {
        $this->assertEqualsCanonicalizing(['AX-1001', 'AX-1016'], $this->search('thinkpad e16'));
        $this->assertEqualsCanonicalizing(['AX-1005', 'AX-1103'], $this->search('dell 27'));
    }

    public function test_search_is_case_insensitive_and_covers_category_name_and_brand(): void
    {
        $lenovoLaptops = Product::visible()->where('category_id', Category::where('slug', 'laptopi')->value('id'))
            ->whereHas('brand', fn ($b) => $b->where('slug', 'lenovo'))->pluck('sku')->all();

        $this->assertNotEmpty($lenovoLaptops);
        $this->assertEqualsCanonicalizing($lenovoLaptops, $this->search('ЛАПТОПИ lenovo'));
        $this->assertEqualsCanonicalizing($lenovoLaptops, $this->search('лаптопи LeNoVo'));
    }

    public function test_sku_exact_match_comes_first_and_fragments_work(): void
    {
        $this->assertSame(['AX-1001'], $this->search('ax-1001'));
        $this->assertSame(['AX-1001'], $this->search('AX 1001'));
        $this->assertSame(['AX-1001'], $this->search('1001'));
    }

    public function test_exact_sku_is_ranked_above_other_matches(): void
    {
        // "AX-1001" is also a fragment of nothing else, so add a product whose name mentions it
        $other = Product::factory()->create(['name' => 'Кабел за AX-1001', 'sku' => 'AX-7777']);

        $skus = $this->search('ax-1001');
        $this->assertSame(['AX-1001', 'AX-7777'], $skus);
        $this->assertSame($other->sku, $skus[1]);
    }

    public function test_spec_text_is_searchable_but_the_description_is_not(): void
    {
        $this->assertContains('AX-1001', $this->search('16 GB'));
        $this->assertNotContains('AX-1013', $this->search('16 GB'));

        Product::factory()->create(['sku' => 'AX-5001', 'name' => 'Нещо', 'description' => 'скритаюнкуума дума']);
        $this->assertSame([], $this->search('скритаюнкуума'));
    }

    public function test_transliteration_is_not_supported(): void
    {
        $this->assertSame([], $this->search('тинкпад'));
        $this->assertFalse($this->getJson('/api/products?q='.urlencode('тинкпад'))->json('meta.fuzzy'));
    }

    public function test_typo_fallback(): void
    {
        $response = $this->getJson('/api/products?q=thinkpda')->assertOk();

        $this->assertTrue($response->json('meta.fuzzy'));
        $this->assertContains('AX-1001', array_column($response->json('data'), 'sku'));
        $this->assertFalse($this->getJson('/api/products?q=thinkpad')->json('meta.fuzzy'));
    }

    public function test_empty_query_is_all_products(): void
    {
        $meta = $this->getJson('/api/products?q=')->json('meta');
        $this->assertSame(34, $meta['total']);
        $this->assertSame('', $meta['query']);
        $this->assertSame(34, $this->getJson('/api/products?q=%20')->json('meta.total'));
    }

    public function test_special_characters_never_match_everything_or_crash(): void
    {
        foreach (['%', '_', '\\', 'a&b', '(', "'", ':*', '!', '<->', '| &'] as $q) {
            $total = $this->getJson('/api/products?q='.urlencode($q))->assertOk()->json('meta.total');
            $this->assertLessThan(34, $total, "q=$q");
        }
    }

    public function test_a_name_match_ranks_above_a_spec_only_match(): void
    {
        $brand = Brand::factory()->create();
        $category = Category::where('slug', 'periferiya-i-aksesoari')->first();
        $spec = Product::factory()->for($brand)->for($category)->create([
            'sku' => 'AX-6001', 'name' => 'Обикновен продукт', 'spec_lines' => ['квазидума в спецификацията'],
        ]);
        $name = Product::factory()->for($brand)->for($category)->create([
            'sku' => 'AX-6002', 'name' => 'Квазидума продукт', 'spec_lines' => ['нищо'],
        ]);

        $this->assertSame(['AX-6002', 'AX-6001'], $this->search('квазидума'));
        $this->assertGreaterThan($spec->id - 1, $name->id);
    }

    public function test_price_sorts_ignore_relevance(): void
    {
        $skus = $this->search('dell', '&sort=price_asc');
        $prices = array_column($this->getJson('/api/products?q=dell&sort=price_asc&per_page=48')->json('data'), 'price');
        $sorted = array_map(fn ($p) => $p['selling']['ex_vat'], $prices);
        $copy = $sorted;
        sort($copy);

        $this->assertSame($copy, $sorted);
        $this->assertNotEmpty($skus);
    }

    public function test_search_composes_with_filters_and_facets(): void
    {
        $json = $this->getJson('/api/products?q=dell&availability[]=in_stock')->json();

        $this->assertSame('search', $json['meta']['pool']);
        $this->assertSame(['availability', 'price', 'brand'], array_column($json['facets'], 'key'));
        $this->assertSame(['dell' => 7], array_column(collect($json['facets'])->firstWhere('key', 'brand')['values'], 'count', 'value'));
    }

    public function test_renaming_a_brand_updates_search_without_touching_updated_at(): void
    {
        $before = DB::table('products')->where('sku', 'AX-1005')->value('updated_at');
        $this->assertContains('AX-1005', $this->search('dell'));

        Brand::where('slug', 'dell')->update(['name' => 'Делтекс']);

        $this->assertSame([], array_diff(['AX-1005', 'AX-1103'], $this->search('делтекс')));
        $this->assertSame($before, DB::table('products')->where('sku', 'AX-1005')->value('updated_at'));
    }

    public function test_renaming_a_category_and_editing_a_product_refresh_search_text(): void
    {
        Category::where('slug', 'monitori')->update(['name' => 'Дисплеи']);
        $this->assertContains('AX-1004', $this->search('дисплеи'));

        Product::where('sku', 'AX-1004')->update(['spec_lines' => ['уникалнаспецлиния']]);
        $this->assertSame(['AX-1004'], $this->search('уникалнаспецлиния'));
    }

    public function test_tokenizer_limits(): void
    {
        $tokens = (new SearchService)->tokens(' Foo  BAR '.str_repeat('x ', 12).str_repeat('я', 80));

        $this->assertCount(8, $tokens);
        $this->assertSame(['foo', 'bar'], array_slice($tokens, 0, 2));
        $this->assertSame(['foo', 'bar', 'x', 'x', 'x', 'x', 'x', 'x'], $tokens);
        $this->assertSame(50, mb_strlen((new SearchService)->tokens(str_repeat('я', 80))[0]));
        $this->assertSame('ax-1001:* & e16:*', (new SearchService)->tsQuery(['ax-1001', 'e16', '&|!()']));
    }

    public function test_search_runs_in_a_constant_number_of_queries(): void
    {
        DB::enableQueryLog();
        $this->getJson('/api/products?q=thinkpad+e16')->assertOk();

        $this->assertLessThanOrEqual(20, count(DB::getQueryLog()));
    }
}
