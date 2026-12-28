<?php

namespace App\Services\Pricing;

use App\Enums\DiscountDisplay;
use App\Enums\DiscountKind;
use App\Enums\DiscountStatus;
use App\Support\Money;
use App\Support\SofiaDate;

/**
 * The single implementation of the shop's pricing rules (general plan section 5), a port of
 * demo/cms-core.js. Everything is integer cents; rounding is half away from zero, which equals
 * Math.round for the non-negative values used here. The client mirror in web/core/pricing is display only.
 */
class PriceCalculator
{
    /** @var list<array{0: int, 1: int}> [min qty, discount bp], highest quantity first */
    private array $tiers;

    private int $vatRateBp;

    private int $shippingCents;

    public function __construct()
    {
        $tiers = config('shop.quantity_tiers');
        usort($tiers, fn (array $a, array $b) => $b[0] <=> $a[0]);

        $this->tiers = $tiers;
        $this->vatRateBp = (int) config('shop.vat_rate_bp');
        $this->shippingCents = (int) config('shop.shipping_cents');
    }

    /** discountStatus() in cms-core.js line 33: both ends inclusive, compared as YYYY-MM-DD. */
    public function status(Discount $d, ?string $today = null): DiscountStatus
    {
        if ($d->kind === null || $d->value <= 0) {
            return DiscountStatus::None;
        }

        $today ??= SofiaDate::today();

        if ($d->startsOn !== null && $today < $d->startsOn) {
            return DiscountStatus::Scheduled;
        }

        if ($d->endsOn !== null && $today > $d->endsOn) {
            return DiscountStatus::Expired;
        }

        return DiscountStatus::Active;
    }

    /** pricing() in cms-core.js line 38. */
    public function productPrice(int $regularCents, Discount $d, ?string $today = null): ProductPrice
    {
        $status = $this->status($d, $today);
        $savings = 0;

        if ($status === DiscountStatus::Active) {
            $savings = $d->kind === DiscountKind::Amount
                ? min($regularCents, $d->value)
                : Money::mulDiv($regularCents, min(10000, $d->value), 10000);
        }

        $selling = $regularCents - $savings;

        $badge = '';
        if ($savings > 0) {
            // U+2212 minus sign, like the demo.
            $badge = $d->display === DiscountDisplay::Amount
                ? '−'.Money::format($savings)
                : '−'.Money::mulDiv($savings, 100, max($regularCents, 1)).'%';
        }

        return new ProductPrice(
            regular: $regularCents,
            status: $status,
            savings: $savings,
            selling: $selling,
            sellingIncVat: Money::incVat($selling, $this->vatRateBp),
            badge: $badge,
        );
    }

    /** Quantity discount in basis points: the first tier (highest first) whose min qty is reached. */
    public function tierDiscountBp(int $qty): int
    {
        foreach ($this->tiers as [$min, $bp]) {
            if ($qty >= $min) {
                return $bp;
            }
        }

        return 0;
    }

    /** "−3%" for qty 5..9, empty when there is no discount. */
    public function tierFactorLabel(int $qty): string
    {
        return $this->percentLabel($this->tierDiscountBp($qty));
    }

    /** round(unitBase × (1 − tier)). Extras are already inside $unitBaseCents (rule 7). */
    public function unitCents(int $unitBaseCents, int $qty): int
    {
        return Money::mulDiv($unitBaseCents, 10000 - $this->tierDiscountBp($qty), 10000);
    }

    public function line(int $unitBaseCents, int $qty): LinePrice
    {
        $unit = $this->unitCents($unitBaseCents, $qty);

        return new LinePrice($unitBaseCents, $this->tierDiscountBp($qty), $unit, $qty, $unit * $qty);
    }

    /** Flat fee for delivery to an address; pickup and empty orders are free. Takes 'delivery'|'pickup' until segment 14 adds the enum. */
    public function shippingCents(string $method, bool $hasItems): int
    {
        return $hasItems && $method === 'delivery' ? $this->shippingCents : 0;
    }

    /**
     * buildOrder() math (cms-core.js line 366): the VAT is computed once on subtotal + shipping.
     *
     * @param  list<LinePrice>  $lines
     */
    public function totals(array $lines, int $shippingCents): Totals
    {
        $subtotal = array_sum(array_map(fn (LinePrice $l) => $l->line, $lines));
        $vat = Money::mulDiv($subtotal + $shippingCents, $this->vatRateBp, 10000);

        return new Totals($subtotal, $shippingCents, $vat, $subtotal + $shippingCents + $vat, $this->vatRateBp);
    }

    /**
     * The "Цена за количество" rows of the product page, built from the configured tiers.
     *
     * @return list<array{label: string, qty: int, unit: int}>
     */
    public function tierTable(int $unitBaseCents): array
    {
        $ascending = array_reverse($this->tiers);
        $rows = [];

        $firstMin = $ascending[0][0] ?? null;
        $rows[] = [
            'label' => $firstMin === null ? '1 бр. или повече' : ($firstMin - 1 <= 1 ? '1 бр.' : '1 – '.($firstMin - 1).' бр.'),
            'qty' => 1,
            'unit' => $this->unitCents($unitBaseCents, 1),
        ];

        foreach ($ascending as $i => [$min, $bp]) {
            $next = $ascending[$i + 1][0] ?? null;
            $range = $next === null ? $min.' и повече бр.' : ($next - 1 === $min ? $min.' бр.' : $min.' – '.($next - 1).' бр.');
            $rows[] = [
                'label' => $range.' ('.$this->percentLabel($bp).')',
                'qty' => $min,
                'unit' => $this->unitCents($unitBaseCents, $min),
            ];
        }

        return $rows;
    }

    private function percentLabel(int $bp): string
    {
        if ($bp <= 0) {
            return '';
        }

        $percent = $bp % 100 === 0 ? (string) intdiv($bp, 100) : rtrim(number_format($bp / 100, 2, ',', ''), '0');

        return '−'.$percent.'%';
    }
}
