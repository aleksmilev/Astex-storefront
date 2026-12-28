<?php

namespace Tests\Unit\Pricing;

use App\Enums\DiscountDisplay;
use App\Enums\DiscountKind;
use App\Enums\DiscountStatus;
use App\Services\Pricing\Discount;
use App\Services\Pricing\PriceCalculator;
use App\Support\Money;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Cases live in tests/Fixtures/pricing-cases.json, shared with the Angular mirror
 * (web/src/app/core/pricing/pricing-cases.json). Keep both copies identical.
 * Formulas: demo/cms-core.js lines 6-45 and 366-380.
 */
class PriceCalculatorTest extends TestCase
{
    private function calc(): PriceCalculator
    {
        return new PriceCalculator;
    }

    private static function fixture(string $key): array
    {
        return json_decode(file_get_contents(__DIR__.'/../../Fixtures/pricing-cases.json'), true)[$key];
    }

    private static function discount(array $d): Discount
    {
        return new Discount(
            $d['kind'] === null ? null : DiscountKind::from($d['kind']),
            $d['value'],
            DiscountDisplay::from($d['display']),
            $d['starts_on'],
            $d['ends_on'],
        );
    }

    public static function statusCases(): iterable
    {
        foreach (self::fixture('status') as $i => $c) {
            yield "status #$i {$c['expected']}" => [$c];
        }
    }

    #[DataProvider('statusCases')]
    public function test_discount_status(array $c): void
    {
        $this->assertSame(
            DiscountStatus::from($c['expected']),
            $this->calc()->status(self::discount($c['discount']), $c['today']),
        );
    }

    public static function productPriceCases(): iterable
    {
        foreach (self::fixture('product_price') as $i => $c) {
            yield "price #$i {$c['status']} {$c['badge']}" => [$c];
        }
    }

    #[DataProvider('productPriceCases')]
    public function test_product_price(array $c): void
    {
        $p = $this->calc()->productPrice($c['regular'], self::discount($c['discount']), $c['today']);

        $this->assertSame($c['regular'], $p->regular);
        $this->assertSame(DiscountStatus::from($c['status']), $p->status);
        $this->assertSame($c['savings'], $p->savings);
        $this->assertSame($c['selling'], $p->selling);
        $this->assertSame($c['selling_inc_vat'], $p->sellingIncVat);
        $this->assertSame($c['badge'], $p->badge);
    }

    public function test_status_defaults_to_today_in_sofia(): void
    {
        $this->travelTo('2026-12-31 22:30:00'); // already 2027-01-01 in Sofia

        $d = new Discount(DiscountKind::Percent, 1000, DiscountDisplay::Percent, '2027-01-01', '2027-01-01');
        $this->assertSame(DiscountStatus::Active, $this->calc()->status($d));
    }

    public function test_legacy_promo_prices_are_reproduced_by_a_fifteen_percent_discount(): void
    {
        $fifteen = new Discount(DiscountKind::Percent, 1500);

        foreach (self::fixture('legacy_promo') as $c) {
            // baseModel in the demo: regular = round(selling / 0.85).
            $this->assertSame($c['regular'], Money::mulDiv($c['selling'], 10000, 8500));
            $this->assertSame($c['selling'], $this->calc()->productPrice($c['regular'], $fifteen, '2026-06-15')->selling);
        }
    }

    public function test_tier_discount_bp(): void
    {
        foreach (self::fixture('tier_bp') as [$qty, $bp]) {
            $this->assertSame($bp, $this->calc()->tierDiscountBp($qty), "qty $qty");
        }

        $this->assertSame('', $this->calc()->tierFactorLabel(4));
        $this->assertSame('−3%', $this->calc()->tierFactorLabel(5));
        $this->assertSame('−5%', $this->calc()->tierFactorLabel(10));
    }

    public function test_unit_cents_and_line(): void
    {
        foreach (self::fixture('unit_cents') as $c) {
            $this->assertSame($c['unit'], $this->calc()->unitCents($c['base'], $c['qty']), "{$c['base']} x {$c['qty']}");
        }

        $line = $this->calc()->line(68900, 5);
        $this->assertSame([68900, 300, 66833, 5, 334165], [$line->unitBase, $line->tierBp, $line->unit, $line->qty, $line->line]);
    }

    public function test_tier_table_rows(): void
    {
        foreach (self::fixture('tier_table') as $c) {
            $rows = array_map(fn ($r) => ['label' => $r['label'], 'unit' => $r['unit']], $this->calc()->tierTable($c['base']));
            $this->assertSame($c['rows'], $rows);
        }
    }

    public function test_shipping_is_charged_only_for_delivery_with_items(): void
    {
        $this->assertSame(590, $this->calc()->shippingCents('delivery', true));
        $this->assertSame(0, $this->calc()->shippingCents('pickup', true));
        $this->assertSame(0, $this->calc()->shippingCents('delivery', false));
    }

    public function test_totals(): void
    {
        foreach (self::fixture('totals') as $c) {
            $lines = array_map(fn ($l) => $this->calc()->line($l['base'], $l['qty']), $c['lines']);
            $t = $this->calc()->totals($lines, $c['shipping']);

            $this->assertSame([$c['subtotal'], $c['shipping'], $c['vat'], $c['total'], 2000], [$t->subtotal, $t->shipping, $t->vat, $t->total, $t->vatRateBp]);
        }
    }

    public function test_product_price_array_uses_the_money_shape(): void
    {
        $p = $this->calc()->productPrice(81059, new Discount(DiscountKind::Percent, 1500), '2026-06-15');

        $this->assertSame(['ex_vat' => 68900, 'inc_vat' => 82680], $p->toArray()['selling']);
    }
}
