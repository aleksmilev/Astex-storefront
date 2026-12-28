<?php

namespace Tests\Feature\Catalog;

use App\Enums\DiscountStatus;
use App\Models\Category;
use App\Models\Product;
use App\Services\Pricing\PriceCalculator;
use App\Support\SofiaDate;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use LogicException;
use Tests\TestCase;

class ProductModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_visible_excludes_archived_products_archived_categories_and_page_categories(): void
    {
        $ok = Product::factory()->create();
        Product::factory()->archived()->create();
        Product::factory()->for(Category::factory()->archived())->create();
        Product::factory()->for(Category::factory()->page())->create();

        $this->assertSame([$ok->id], Product::visible()->pluck('id')->all());
    }

    public function test_in_stock_scope(): void
    {
        $in = Product::factory()->create();
        Product::factory()->onRequest()->create();

        $this->assertSame([$in->id], Product::inStock()->pluck('id')->all());
    }

    public function test_price_matches_the_calculator_for_active_scheduled_and_expired_discounts(): void
    {
        // 2026-06-15 10:00 UTC is 13:00 in Sofia.
        Carbon::setTestNow('2026-06-15 10:00:00');
        $calc = app(PriceCalculator::class);

        $cases = [
            'active' => Product::factory()->percentDiscount(1500, '2026-06-01', '2026-06-30')->create(['price_cents' => 13900]),
            'scheduled' => Product::factory()->percentDiscount(1500, '2026-06-16')->create(['price_cents' => 13900]),
            'expired' => Product::factory()->percentDiscount(1500, null, '2026-06-14')->create(['price_cents' => 13900]),
            'amount' => Product::factory()->amountDiscount(1000)->create(['price_cents' => 13900]),
            'none' => Product::factory()->create(['price_cents' => 13900]),
        ];

        foreach ($cases as $key => $product) {
            $product = $product->fresh();
            $expected = $calc->productPrice(13900, $product->discount(), '2026-06-15');
            $this->assertEquals($expected, $product->price(), $key);
        }

        $this->assertSame(DiscountStatus::Active, $cases['active']->fresh()->price()->status);
        $this->assertSame(11815, $cases['active']->fresh()->price()->selling);
        $this->assertSame(DiscountStatus::Scheduled, $cases['scheduled']->fresh()->price()->status);
        $this->assertSame(13900, $cases['scheduled']->fresh()->price()->selling);
        $this->assertSame(DiscountStatus::Expired, $cases['expired']->fresh()->price()->status);
        $this->assertSame(12900, $cases['amount']->fresh()->price()->selling);

        Carbon::setTestNow();
    }

    public function test_price_uses_sofia_today_when_no_date_is_given(): void
    {
        // 22:30 UTC on 30 June is already 1 July in Sofia, so a promo ending 30 June has expired.
        Carbon::setTestNow('2026-06-30 22:30:00');
        $p = Product::factory()->percentDiscount(1000, null, '2026-06-30')->create(['price_cents' => 10000]);

        $this->assertSame('2026-07-01', SofiaDate::today());
        $this->assertSame(DiscountStatus::Expired, $p->fresh()->price()->status);

        Carbon::setTestNow();
    }

    public function test_changing_the_sku_throws(): void
    {
        $p = Product::factory()->create(['sku' => 'AX-1001']);
        $p->sku = 'AX-9999';

        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('SKU is immutable');
        $p->save();
    }

    public function test_other_fields_can_be_updated_and_sku_is_unique_ignoring_case(): void
    {
        $p = Product::factory()->create(['sku' => 'AX-1001']);
        $p->update(['price_cents' => 5000]);
        $this->assertSame(5000, $p->fresh()->price_cents);

        $this->expectException(QueryException::class);
        Product::factory()->create(['sku' => 'ax-1001']);
    }

    public function test_short_spec_joins_the_lines(): void
    {
        $p = Product::factory()->make(['spec_lines' => ['Core Ultra 5', '16 GB RAM', '512 GB SSD']]);

        $this->assertSame('Core Ultra 5 · 16 GB RAM · 512 GB SSD', $p->shortSpec());
        $this->assertSame('', Product::factory()->make(['spec_lines' => []])->shortSpec());
    }

    public function test_attribute_values_round_trip_scalars_and_objects(): void
    {
        $values = [
            'ram_gb' => 16,
            'os' => 'Windows 11 Pro',
            'avr' => true,
            'cpu' => ['value' => 'Core Ultra 5', 'display' => 'Intel Core Ultra 5 125U'],
        ];
        $p = Product::factory()->create(['attribute_values' => $values]);

        // jsonb does not keep key order.
        $this->assertEquals($values, $p->fresh()->attribute_values);
    }

    public function test_empty_attribute_values_are_stored_as_a_json_object(): void
    {
        $p = Product::factory()->create(['attribute_values' => []]);

        $this->assertSame('{}', DB::table('products')->where('id', $p->id)->value('attribute_values'));
        $this->assertSame([], $p->fresh()->attribute_values);
    }

    public function test_promo_active_scope_agrees_with_the_discount_status_at_boundaries(): void
    {
        $today = '2026-06-15';
        $products = [
            Product::factory()->create(),
            Product::factory()->percentDiscount(1000)->create(),
            Product::factory()->percentDiscount(0)->create(),
            Product::factory()->percentDiscount(1000, $today)->create(),
            Product::factory()->percentDiscount(1000, null, $today)->create(),
            Product::factory()->percentDiscount(1000, '2026-06-16')->create(),
            Product::factory()->percentDiscount(1000, null, '2026-06-14')->create(),
            Product::factory()->amountDiscount(500, '2026-06-01', '2026-06-30')->create(),
        ];

        $expected = collect($products)
            ->filter(fn (Product $p) => $p->fresh()->price($today)->status === DiscountStatus::Active)
            ->pluck('id')->sort()->values()->all();

        $this->assertCount(4, $expected);
        $this->assertSame($expected, Product::promoActive($today)->pluck('id')->sort()->values()->all());
    }

    public function test_images_options_and_main_image(): void
    {
        $p = Product::factory()->withOptions()->withImage()->create();
        $p->images()->create(['path' => 'products/x/second.jpg', 'position' => 1]);

        $p = $p->fresh();
        $this->assertSame(0, $p->mainImage()->position);
        $this->assertCount(2, $p->images);
        $this->assertSame(['Памет (RAM)', 'Диск'], $p->optionGroups->pluck('label')->all());
        $this->assertSame([0, 7000], $p->optionGroups[0]->choices->pluck('extra_cents')->all());
        $this->assertTrue($p->hasPricedOptions());
        $this->assertFalse(Product::factory()->create()->hasPricedOptions());
        $this->assertStringEndsWith('-card.webp', $p->mainImage()->url());
        $this->assertStringEndsWith('.jpg', $p->images[1]->url('full'));
    }

    public function test_option_extra_cannot_be_negative(): void
    {
        $this->expectException(QueryException::class);
        Product::factory()->withOptions()->create()->optionGroups()->first()->choices()->create(['label' => 'x', 'extra_cents' => -1]);
    }

    public function test_updated_at_token_has_microseconds(): void
    {
        $p = Product::factory()->create();
        $first = $p->fresh()->updated_at->format('Y-m-d H:i:s.u');
        $p->update(['price_cents' => 1234]);

        $this->assertNotSame($first, $p->fresh()->updated_at->format('Y-m-d H:i:s.u'));
    }
}
