<?php

namespace Tests\Feature\Catalog;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class ProductDetailApiTest extends TestCase
{
    use SeedsDemoCatalog;

    private const SLUG = 'lenovo-thinkpad-e16-gen-2-16-ax-1001';

    public function test_ax_1001_detail(): void
    {
        $json = $this->getJson('/api/products/'.self::SLUG)->assertOk()->json();

        $this->assertSame('AX-1001', $json['sku']);
        $this->assertTrue($json['has_options']);
        $this->assertSame('36 месеца', $json['warranty']);
        $this->assertSame(['Core Ultra 5 125U', '16 GB RAM', '512 GB SSD', 'Windows 11 Pro'], $json['spec_lines']);
        $this->assertNotEmpty($json['description']);

        $this->assertSame(['Памет (RAM)', 'Диск'], array_column($json['option_groups'], 'label'));
        $this->assertSame(
            [['ex_vat' => 0, 'inc_vat' => 0], ['ex_vat' => 7000, 'inc_vat' => 8400]],
            array_column($json['option_groups'][0]['choices'], 'extra'),
        );
        $this->assertSame(6000, $json['option_groups'][1]['choices'][1]['extra']['ex_vat']);

        $this->assertSame([null, 'Основни', 'Свързаност и корпус', null, null], array_column($json['spec_table'], 'group'));
        $this->assertSame(['Марка', 'Продуктов код'], array_column($json['spec_table'][0]['rows'], 'label'));
        $this->assertSame('Гаранция / срок', $json['spec_table'][4]['rows'][0]['label']);

        $this->assertSame(
            ['in_stock' => true, 'text' => 'Срок за доставка на налични артикули: 1–3 работни дни.'],
            $json['delivery'],
        );
        $this->assertCount(1, $json['images']);
        $this->assertSame($json['image'], $json['images'][0]);
    }

    public function test_on_request_product_has_the_other_delivery_text(): void
    {
        $slug = Product::where('sku', 'AX-1099')->value('slug');

        $this->getJson("/api/products/$slug")->assertOk()
            ->assertJsonPath('in_stock', false)
            ->assertJsonPath('delivery.text', 'Срокът за доставка се уточнява при запитване.');
    }

    public function test_promo_product_carries_the_card_price_block(): void
    {
        $slug = Product::where('sku', 'AX-1009')->value('slug');

        $this->getJson("/api/products/$slug")->assertOk()
            ->assertJsonPath('price.selling.ex_vat', 11815)
            ->assertJsonPath('price.badge', '−15%');
    }

    public function test_promo_end_date_is_exposed_only_while_the_promotion_is_active(): void
    {
        $product = Product::where('sku', 'AX-1009')->firstOrFail();
        $original = $product->only(['discount_starts_on', 'discount_ends_on']);

        try {
            $product->update(['discount_starts_on' => null, 'discount_ends_on' => '2099-12-31']);
            $this->getJson("/api/products/{$product->slug}")->assertOk()->assertJsonPath('promo_ends_on', '2099-12-31');

            $product->update(['discount_ends_on' => null]);
            $this->getJson("/api/products/{$product->slug}")->assertOk()->assertJsonPath('promo_ends_on', null);

            $product->update(['discount_ends_on' => '2000-01-01']);
            $this->getJson("/api/products/{$product->slug}")->assertOk()->assertJsonPath('promo_ends_on', null);
        } finally {
            $product->update($original);
        }
    }

    public function test_related_follows_the_complement_algorithm(): void
    {
        $related = $this->getJson('/api/products/'.self::SLUG)->json('related');

        $this->assertCount(4, $related);
        $this->assertSame(
            ['Монитори', 'Периферия и аксесоари', 'Софтуер и лицензи'],
            array_slice(array_column(array_column($related, 'category'), 'name'), 0, 3),
        );
        $this->assertTrue(collect($related)->every(fn ($c) => $c['in_stock'] && $c['sku'] !== 'AX-1001'));
    }

    public function test_related_excludes_out_of_stock_products(): void
    {
        // AX-1008 is the out-of-stock Synology NAS in «Сървъри и сторидж», a complement of UPS products.
        $this->assertFalse(Product::where('sku', 'AX-1008')->value('in_stock'));
        $ups = Product::where('category_id', Category::where('slug', 'ups-i-zahranvane')->value('id'))->orderBy('id')->first();

        $related = $this->getJson("/api/products/{$ups->slug}")->json('related');

        $this->assertNotContains('AX-1008', array_column($related, 'sku'));
        $this->assertContains('Сървъри и сторидж', array_column(array_column($related, 'category'), 'name'));
    }

    public function test_category_without_complements_has_no_related(): void
    {
        $product = Product::factory()->create(['category_id' => Category::where('slug', 'printeri-i-mfu')->value('id')]);
        $category = Category::where('slug', 'printeri-i-mfu')->first();
        $category->complements()->detach();

        $this->getJson("/api/products/{$product->slug}")->assertOk()->assertJsonPath('related', []);
    }

    public function test_related_fills_up_with_the_remaining_candidates_by_id(): void
    {
        $slug = Product::where('sku', 'AX-1011')->value('slug'); // a switch: complements Сървъри + UPS
        $related = $this->getJson("/api/products/$slug")->json('related');

        $this->assertLessThanOrEqual(4, count($related));
        $ids = array_column($related, 'id');
        $this->assertSame(count($ids), count(array_unique($ids)));
        $this->assertNotContains(Product::where('sku', 'AX-1011')->value('id'), $ids);
    }

    public function test_archived_product_and_product_in_archived_category_are_404(): void
    {
        Product::where('sku', 'AX-1001')->update(['is_archived' => true]);
        $this->getJson('/api/products/'.self::SLUG)->assertNotFound()->assertExactJson(['message' => 'Продуктът не е наличен.']);

        $slug = Product::where('sku', 'AX-1004')->value('slug');
        Category::where('slug', 'monitori')->update(['is_archived' => true]);
        $this->getJson("/api/products/$slug")->assertNotFound();
    }

    public function test_unknown_slug_is_a_plain_404(): void
    {
        $this->getJson('/api/products/nqma-takъv')->assertNotFound()->assertExactJson(['message' => 'Продуктът не е наличен.']);
    }

    public function test_old_slug_returns_a_redirect_hint(): void
    {
        $product = Product::where('sku', 'AX-1001')->first();
        $product->update(['name' => 'Lenovo ThinkPad E16 Gen 3']);
        $new = $product->fresh()->slug;
        $this->assertNotSame(self::SLUG, $new);

        $this->getJson('/api/products/'.self::SLUG)->assertNotFound()
            ->assertExactJson(['message' => 'Продуктът не е наличен.', 'redirect' => ['slug' => $new]]);
        $this->getJson("/api/products/$new")->assertOk();
    }

    public function test_detail_uses_a_constant_number_of_queries(): void
    {
        DB::enableQueryLog();
        $this->getJson('/api/products/'.self::SLUG)->assertOk();

        $this->assertLessThanOrEqual(16, count(DB::getQueryLog()));
    }
}
