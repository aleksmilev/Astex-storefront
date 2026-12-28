<?php

namespace Tests\Feature\Catalog;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SearchIndexTest extends TestCase
{
    use RefreshDatabase;

    private function hits(Product $p, string $query): bool
    {
        return DB::selectOne(
            "SELECT search_vector @@ plainto_tsquery('simple', astex_unaccent(lower(?))) AS hit FROM products WHERE id = ?",
            [$query, $p->id],
        )->hit;
    }

    private function thinkpad(array $overrides = []): Product
    {
        return Product::factory()
            ->for(Brand::factory()->state(['name' => 'Lenovo', 'slug' => 'lenovo']))
            ->create($overrides + [
                'name' => 'Lenovo ThinkPad E16',
                'sku' => 'AX-1001',
                'spec_lines' => ['16 GB RAM'],
                'description' => 'Лаптоп за офис.',
            ]);
    }

    public function test_name_sku_and_brand_match(): void
    {
        $p = $this->thinkpad();

        $this->assertTrue($this->hits($p, 'thinkpad'));
        $this->assertTrue($this->hits($p, 'ax 1001'));
        $this->assertTrue($this->hits($p, 'AX-1001'));
        $this->assertTrue($this->hits($p, 'lenovo'));
        $this->assertTrue($this->hits($p, '16 gb'));
        $this->assertFalse($this->hits($p, 'dell'));
    }

    public function test_cyrillic_and_accent_insensitive_matching(): void
    {
        $p = $this->thinkpad(['spec_lines' => ['сензорен екран']]);

        $this->assertTrue($this->hits($p, 'екран'));
        $this->assertTrue($this->hits($p, 'ЕКРАН'));
        $this->assertTrue($this->hits($p, 'офис'));
        $this->assertSame('cafe', DB::selectOne("SELECT astex_unaccent('café') AS t")->t);
    }

    public function test_attribute_values_and_displays_are_indexed(): void
    {
        $p = $this->thinkpad(['attribute_values' => [
            'cpu' => ['value' => 'Core Ultra 5', 'display' => 'Intel Core Ultra 5 125U'],
            'os' => 'Windows 11 Pro',
        ]]);

        $this->assertTrue($this->hits($p, '125u'));
        $this->assertTrue($this->hits($p, 'ultra'));
        $this->assertTrue($this->hits($p, 'windows'));
    }

    public function test_category_name_is_part_of_the_vector(): void
    {
        $p = Product::factory()->for(Category::factory()->state(['name' => 'Лаптопи']))->create();

        $this->assertTrue($this->hits($p, 'лаптопи'));
    }

    public function test_updating_the_product_refreshes_the_vector(): void
    {
        $p = $this->thinkpad();
        $this->assertFalse($this->hits($p, 'yoga'));

        $p->update(['name' => 'Lenovo Yoga Slim']);

        $this->assertTrue($this->hits($p, 'yoga'));
        $this->assertFalse($this->hits($p, 'thinkpad'));
    }

    public function test_renaming_the_brand_updates_the_vector_without_touching_updated_at(): void
    {
        $p = $this->thinkpad();
        $before = DB::table('products')->where('id', $p->id)->value('updated_at');

        $p->brand->update(['name' => 'Legion']);

        $this->assertTrue($this->hits($p, 'legion'));
        $this->assertFalse($this->hits($p, 'lenovo thinkpad zzz'));
        $this->assertSame($before, DB::table('products')->where('id', $p->id)->value('updated_at'));
    }

    public function test_renaming_the_category_updates_the_vector_without_touching_updated_at(): void
    {
        $p = Product::factory()->create();
        $before = DB::table('products')->where('id', $p->id)->value('updated_at');

        $p->category->update(['name' => 'Рутери']);

        $this->assertTrue($this->hits($p, 'рутери'));
        $this->assertSame($before, DB::table('products')->where('id', $p->id)->value('updated_at'));
    }

    public function test_trigram_index_tolerates_typos(): void
    {
        $this->thinkpad();

        $row = DB::selectOne(
            "SELECT word_similarity('thinkpd', astex_unaccent(lower(name || ' ' || sku))) AS w,
                    astex_unaccent(lower(name || ' ' || sku)) % 'thinkpad' AS hit
             FROM products",
        );

        $this->assertGreaterThan(0.3, $row->w);
        $this->assertTrue($row->hit === true || $row->hit === 't' || $row->hit === 1);
    }

    public function test_indexes_exist(): void
    {
        $names = collect(DB::select("SELECT indexname FROM pg_indexes WHERE tablename = 'products'"))->pluck('indexname');

        $this->assertTrue($names->contains('products_search_vector_idx'));
        $this->assertTrue($names->contains('products_name_sku_trgm'));
    }
}
