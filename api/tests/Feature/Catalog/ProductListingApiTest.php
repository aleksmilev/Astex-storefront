<?php

namespace Tests\Feature\Catalog;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class ProductListingApiTest extends TestCase
{
    use SeedsDemoCatalog;

    /** @return list<string> */
    private function skus(string $query): array
    {
        return array_column($this->getJson("/api/products?$query")->assertOk()->json('data'), 'sku');
    }

    public function test_pools(): void
    {
        $all = $this->getJson('/api/products?per_page=48')->json();
        $this->assertSame('all', $all['meta']['pool']);
        $this->assertSame(34, $all['meta']['total']);
        $this->assertSame(34, $all['meta']['pool_total']);
        $this->assertCount(34, $all['data']);

        $promo = $this->getJson('/api/products?promo=1')->json();
        $this->assertSame('promo', $promo['meta']['pool']);
        $this->assertSame(5, $promo['meta']['total']);
        $this->assertTrue(collect($promo['data'])->every(fn ($c) => $c['price']['promo']));

        $laptops = $this->getJson('/api/products?category=laptopi')->json();
        $this->assertSame('category', $laptops['meta']['pool']);
        $this->assertSame(9, $laptops['meta']['total']);
        $this->assertSame(['name' => 'Лаптопи', 'slug' => 'laptopi'], $laptops['meta']['category']);
        $this->assertSame([], $laptops['facets']);
    }

    public function test_pool_priority_is_search_then_promo_then_category(): void
    {
        $this->assertSame('search', $this->getJson('/api/products?q=&promo=1&category=laptopi')->json('meta.pool'));
        $this->assertSame('promo', $this->getJson('/api/products?promo=1&category=laptopi')->json('meta.pool'));
        $this->assertSame(34, $this->getJson('/api/products?q=')->json('meta.total'));
        $this->assertSame('', $this->getJson('/api/products?q=%20%20')->json('meta.query'));
    }

    public function test_unknown_archived_or_page_category_is_404(): void
    {
        $this->getJson('/api/products?category=nqma')->assertNotFound();
        $this->getJson('/api/products?category=izrabotka-na-saitove')->assertNotFound();

        Category::where('slug', 'monitori')->update(['is_archived' => true]);
        $this->getJson('/api/products?category=monitori')->assertNotFound();
    }

    public function test_availability_filter(): void
    {
        $this->assertSame(['AX-1099'], $this->skus('category=laptopi&availability[]=on_request'));
        $this->assertCount(8, $this->skus('category=laptopi&availability[]=in_stock'));
        $this->assertCount(9, $this->skus('category=laptopi&availability[]=in_stock&availability[]=on_request'));
    }

    public function test_price_buckets_use_the_selling_price(): void
    {
        $edge = Product::factory()->percentDiscount(1500)->create(['price_cents' => 10500]); // sells at 89,25 €
        $plain = Product::factory()->create(['price_cents' => 10000]);                       // exactly 100 €

        $lt100 = $this->skus('price[]=lt100&per_page=48');
        $this->assertContains($edge->sku, $lt100);
        $this->assertNotContains($plain->sku, $lt100);

        $mid = $this->skus('price[]=100-499&per_page=48');
        $this->assertContains($plain->sku, $mid);
        $this->assertNotContains($edge->sku, $mid);

        $this->assertSame(
            34 + 2,
            collect(['lt100', '100-499', '500-999', 'gte1000'])->sum(fn ($b) => count($this->skus("price[]=$b&per_page=48"))),
        );
    }

    public function test_brand_or_inside_a_group_and_across_groups(): void
    {
        $lenovo = $this->skus('category=laptopi&brand[]=lenovo');
        $hp = $this->skus('category=laptopi&brand[]=hp');
        $both = $this->skus('category=laptopi&brand[]=lenovo&brand[]=hp');

        $this->assertNotEmpty($lenovo);
        $this->assertNotEmpty($hp);
        $this->assertEqualsCanonicalizing([...$lenovo, ...$hp], $both);

        // AND across groups: the on-request laptop is in the result only if its brand was selected
        $brandOfOnRequest = Product::where('sku', 'AX-1099')->first()->brand->slug;
        $in = $this->skus("category=laptopi&brand[]=$brandOfOnRequest&availability[]=on_request");
        $this->assertSame(['AX-1099'], $in);
        $this->assertSame([], $this->skus('category=laptopi&brand[]=no-such&availability[]=on_request'));
    }

    public function test_attribute_filters_match_structured_values(): void
    {
        $skus = $this->skus('category=laptopi&attr[screen_in][]='.urlencode('15,6"'));
        $this->assertEqualsCanonicalizing(['AX-1013', 'AX-1018'], $skus);

        $ram = $this->skus('category=laptopi&attr[ram_gb][]=8');
        $this->assertEqualsCanonicalizing(['AX-1013', 'AX-1018'], $ram);

        $object = $this->skus('category=laptopi&attr[cpu][]=Core+Ultra+5');
        $this->assertContains('AX-1001', $object); // stored as {value, display}

        // attribute filters apply only in single-category pools and only for filterable attributes
        $this->assertSame(34, $this->getJson('/api/products?attr[ram_gb][]=8&per_page=1')->json('meta.total'));
        $this->assertSame(9, $this->getJson('/api/products?category=laptopi&attr[storage][]=x')->json('meta.total'));
    }

    public function test_sorting_by_selling_price_with_id_tie_break(): void
    {
        $asc = $this->getJson('/api/products?sort=price_asc&per_page=48')->json('data');
        $prices = array_map(fn ($c) => $c['price']['selling']['ex_vat'], $asc);
        $sorted = $prices;
        sort($sorted);
        $this->assertSame($sorted, $prices);

        $desc = $this->getJson('/api/products?sort=price_desc&per_page=48')->json('data');
        $this->assertSame(array_reverse($sorted), array_map(fn ($c) => $c['price']['selling']['ex_vat'], $desc));

        $a = Product::factory()->create(['price_cents' => 777]);
        $b = Product::factory()->create(['price_cents' => 777]);
        $ids = array_column($this->getJson('/api/products?sort=price_asc&per_page=2')->json('data'), 'id');
        $this->assertSame([$a->id, $b->id], $ids);
        $ids = array_column($this->getJson('/api/products?sort=price_desc&price[]=lt100&per_page=48')->json('data'), 'id');
        $this->assertSame([$a->id, $b->id], array_slice($ids, array_search($a->id, $ids), 2));
    }

    public function test_recommended_sort_is_id_order(): void
    {
        $ids = array_column($this->getJson('/api/products?per_page=48')->json('data'), 'id');
        $sorted = $ids;
        sort($sorted);
        $this->assertSame($sorted, $ids);
    }

    public function test_pagination_meta(): void
    {
        $page3 = $this->getJson('/api/products?per_page=5&page=3')->json();
        $this->assertCount(5, $page3['data']);
        $this->assertSame(
            ['pool' => 'all', 'category' => null, 'query' => null, 'fuzzy' => false, 'total' => 34, 'pool_total' => 34,
                'page' => 3, 'per_page' => 5, 'last_page' => 7, 'sort' => 'rec'],
            $page3['meta'],
        );

        $beyond = $this->getJson('/api/products?per_page=5&page=99')->json();
        $this->assertSame([], $beyond['data']);
        $this->assertSame(34, $beyond['meta']['total']);
        $this->assertSame(7, $beyond['meta']['last_page']);

        $this->assertCount(4, $this->getJson('/api/products?per_page=5&page=7')->json('data'));
    }

    public function test_total_and_pool_total_differ_when_filtered(): void
    {
        $meta = $this->getJson('/api/products?category=laptopi&availability[]=in_stock')->json('meta');
        $this->assertSame(8, $meta['total']);
        $this->assertSame(9, $meta['pool_total']);
    }

    public function test_invalid_values_are_ignored_or_clamped(): void
    {
        $meta = $this->getJson('/api/products?availability[]=zzz&price[]=cheap&brand[]=&sort=bogus&per_page=1000&page=0')
            ->assertOk()->json('meta');

        $this->assertSame(34, $meta['total']);
        $this->assertSame('rec', $meta['sort']);
        $this->assertSame(48, $meta['per_page']);
        $this->assertSame(1, $meta['page']);
        $this->getJson('/api/products?brand[]=no-such-brand')->assertOk()->assertJsonPath('meta.total', 0);
        $this->getJson('/api/products?availability=nope')->assertUnprocessable();
    }

    public function test_archived_products_are_not_listed(): void
    {
        Product::where('sku', 'AX-1001')->update(['is_archived' => true]);

        $this->assertNotContains('AX-1001', $this->skus('category=laptopi'));
    }

    public function test_query_count_does_not_grow_with_the_page_size(): void
    {
        $count = function (string $q): int {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->getJson("/api/products?$q")->assertOk();

            return count(DB::getQueryLog());
        };

        $small = $count('per_page=2');
        $big = $count('per_page=48&sort=price_asc&brand[]=hp');

        $this->assertLessThanOrEqual(9, $small);
        $this->assertLessThanOrEqual(9, $big);
    }
}
