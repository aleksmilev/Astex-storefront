<?php

namespace Tests\Feature\Catalog;

use App\Models\Brand;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class ProductFacetsApiTest extends TestCase
{
    use SeedsDemoCatalog;

    /** @return array<string, array<string, int>> group key => value => count */
    private function counts(string $query): array
    {
        $out = [];
        foreach ($this->getJson("/api/products?$query&per_page=1")->assertOk()->json('facets') as $facet) {
            $out[$facet['key']] = array_column($facet['values'], 'count', 'value');
        }

        return $out;
    }

    public function test_laptop_facets_without_filters(): void
    {
        $facets = $this->getJson('/api/products?category=laptopi')->json('facets');

        $this->assertSame(['availability', 'price', 'brand', 'attr.cpu', 'attr.ram_gb', 'attr.screen_in'], array_column($facets, 'key'));
        $this->assertSame(
            ['Наличност', 'Цена без ДДС', 'Марка', 'Процесор', 'Памет (RAM)', 'Екран'],
            array_column($facets, 'label'),
        );

        $counts = $this->counts('category=laptopi');
        $this->assertSame(['in_stock' => 8, 'on_request' => 1], $counts['availability']);
        $this->assertSame(['100-499' => 1, '500-999' => 6, 'gte1000' => 2], $counts['price']);
        $this->assertSame(['acer' => 2, 'asus' => 1, 'dell' => 2, 'hp' => 2, 'lenovo' => 2], $counts['brand']);
        $this->assertSame(['8' => 2, '16' => 6, '32' => 1], $counts['attr.ram_gb']);
        $this->assertSame(['14"' => 4, '15,6"' => 2, '16"' => 3], $counts['attr.screen_in']);
    }

    public function test_value_labels(): void
    {
        $facets = collect($this->getJson('/api/products?category=laptopi')->json('facets'))->keyBy('key');

        $this->assertSame(['В наличност', 'По заявка'], array_column($facets['availability']['values'], 'label'));
        $this->assertSame(['100–499 €', '500–999 €', 'от 1000 €'], array_column($facets['price']['values'], 'label'));
        $this->assertSame(['Acer', 'ASUS', 'Dell', 'HP', 'Lenovo'], array_column($facets['brand']['values'], 'label'));
        $this->assertSame(['8 GB', '16 GB', '32 GB'], array_column($facets['attr.ram_gb']['values'], 'label'));
        $this->assertSame(['14"', '15,6"', '16"'], array_column($facets['attr.screen_in']['values'], 'label'));
    }

    public function test_selecting_a_brand_keeps_its_own_counts_and_shrinks_the_others(): void
    {
        $counts = $this->counts('category=laptopi&brand[]=lenovo');

        $this->assertSame(['acer' => 2, 'asus' => 1, 'dell' => 2, 'hp' => 2, 'lenovo' => 2], $counts['brand']);
        $this->assertSame(['in_stock' => 2, 'on_request' => 0], $counts['availability']);
        $this->assertSame(['100-499' => 0, '500-999' => 2, 'gte1000' => 0], $counts['price']);
        $this->assertSame(['14"' => 0, '15,6"' => 0, '16"' => 2], $counts['attr.screen_in']);
    }

    public function test_selecting_dell_keeps_the_brand_counts_and_limits_the_other_groups_to_dell(): void
    {
        $counts = $this->counts('category=laptopi&brand[]=dell');

        $this->assertSame(['acer' => 2, 'asus' => 1, 'dell' => 2, 'hp' => 2, 'lenovo' => 2], $counts['brand']);
        $this->assertSame(['in_stock' => 1, 'on_request' => 1], $counts['availability']);
        $this->assertSame(['14"' => 2, '15,6"' => 0, '16"' => 0], $counts['attr.screen_in']);
    }

    public function test_a_value_reduced_to_zero_stays_listed_and_active_flags_are_set(): void
    {
        $facets = collect($this->getJson('/api/products?category=laptopi&brand[]=lenovo')->json('facets'))->keyBy('key');

        $brand = collect($facets['brand']['values'])->keyBy('value');
        $this->assertTrue($brand['lenovo']['active']);
        $this->assertFalse($brand['hp']['active']);

        $onRequest = collect($facets['availability']['values'])->firstWhere('value', 'on_request');
        $this->assertSame(0, $onRequest['count']);
    }

    public function test_attribute_counts_are_disjunctive_within_their_own_group(): void
    {
        $counts = $this->counts('category=laptopi&attr[screen_in][]='.urlencode('15,6"'));

        $this->assertSame(['14"' => 4, '15,6"' => 2, '16"' => 3], $counts['attr.screen_in']);
        $this->assertSame(['acer' => 2, 'asus' => 0, 'dell' => 0, 'hp' => 0, 'lenovo' => 0], $counts['brand']);
        $this->assertSame(['8' => 2, '16' => 0, '32' => 0], $counts['attr.ram_gb']);
    }

    public function test_15_6_inch_laptops_are_counted_and_filterable(): void
    {
        $this->assertSame(2, $this->counts('category=laptopi')['attr.screen_in']['15,6"']);

        $skus = array_column($this->getJson('/api/products?category=laptopi&attr[screen_in][]='.urlencode('15,6"'))->json('data'), 'sku');
        $this->assertEqualsCanonicalizing(['AX-1013', 'AX-1018'], $skus);
    }

    public function test_search_and_promo_pools_only_get_the_base_groups(): void
    {
        $this->assertSame(['availability', 'price', 'brand'], array_keys($this->counts('promo=1')));
        $this->assertSame(['availability', 'price', 'brand'], array_keys($this->counts('q=')));
        $this->assertSame(['availability', 'price', 'brand'], array_keys($this->counts('')));
    }

    public function test_values_absent_from_the_pool_are_not_returned(): void
    {
        $counts = $this->counts('promo=1');

        $this->assertSame(['in_stock' => 5], $counts['availability']);
        $this->assertArrayNotHasKey('gte1000', $counts['price']);
        $this->assertArrayNotHasKey('lenovo', $counts['brand']);
    }

    public function test_non_filterable_attributes_have_no_facet(): void
    {
        $keys = array_keys($this->counts('category=monitori'));

        $this->assertSame(['availability', 'price', 'brand'], $keys);
    }

    public function test_facets_ignore_pagination_and_price_buckets_follow_selling_prices(): void
    {
        $page = $this->counts('category=laptopi&per_page=1&page=3');
        $this->assertSame(9, array_sum($page['brand']));

        $brand = Brand::factory()->create(['name' => 'Zeta', 'slug' => 'zeta']);
        Product::factory()->for($brand)->percentDiscount(1500)->create(['price_cents' => 10500]);

        $this->assertSame(3, $this->counts('q=')['price']['lt100']); // 105,00 € at −15 % sells for 89,25 €
    }

    public function test_query_count_is_bounded_by_the_number_of_groups(): void
    {
        DB::enableQueryLog();
        $this->getJson('/api/products?category=laptopi&brand[]=lenovo&availability[]=in_stock&attr[ram_gb][]=16')->assertOk();

        // 6 groups: 6 value sets + 6 counts, plus category, attributes, 2 counts, ids and 4 card queries
        $this->assertLessThanOrEqual(2 * 6 + 4 + 8, count(DB::getQueryLog()));
    }
}
