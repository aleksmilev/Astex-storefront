<?php

namespace App\Filament\Support;

use App\Enums\DiscountDisplay;
use App\Enums\DiscountKind;
use App\Enums\DiscountStatus;
use App\Services\Pricing\Discount;
use App\Services\Pricing\PriceCalculator;
use App\Support\Money;
use App\Support\SofiaDate;
use InvalidArgumentException;

/**
 * What the prices tab shows live under the inputs (segment 04, rule 16): the VAT line and the promotion
 * caption, computed with PriceCalculator on the Sofia calendar date, so the admin sees what the storefront will.
 */
final class PricePreview
{
    /**
     * @param  array<string, mixed>  $discount  The form's `discount` state (on, kind, value_input, display, starts_on, ends_on).
     * @return array{vat: ?string, caption: ?string, now: ?string, regular: ?string, badge: ?string}
     */
    public static function build(?string $price, array $discount, ?string $today = null): array
    {
        $empty = ['vat' => null, 'caption' => null, 'now' => null, 'regular' => null, 'badge' => null];

        try {
            $cents = Money::fromDecimalString((string) $price);
        } catch (InvalidArgumentException) {
            return $empty;
        }

        if ($cents < 0) {
            return $empty;
        }

        $on = ! empty($discount['on']);
        $value = $on ? self::parseValue((string) ($discount['value_input'] ?? '')) : 0;

        if ($on && $value === null) {
            return ['vat' => 'С ДДС: '.Money::format(Money::incVat($cents))] + $empty;
        }

        $discountModel = new Discount(
            $on ? DiscountKind::tryFrom((string) ($discount['kind'] ?? 'percent')) : null,
            (int) $value,
            DiscountDisplay::tryFrom((string) ($discount['display'] ?? 'percent')) ?? DiscountDisplay::Percent,
            self::date($discount['starts_on'] ?? null),
            self::date($discount['ends_on'] ?? null),
        );

        $result = app(PriceCalculator::class)->productPrice($cents, $discountModel, $today ?? SofiaDate::today());
        $active = $result->status === DiscountStatus::Active;

        return [
            'vat' => 'С ДДС: '.Money::format(Money::incVat($cents)),
            'caption' => match ($result->status) {
                DiscountStatus::Scheduled => 'Планирана промоция · от '.SofiaDate::formatDate($discountModel->startsOn),
                DiscountStatus::Expired => 'Изтекла промоция · до '.SofiaDate::formatDate($discountModel->endsOn),
                DiscountStatus::Active => 'Активна промоция',
                default => 'Няма активно намаление',
            },
            'now' => Money::format($active ? $result->selling : $cents),
            'regular' => $active ? Money::format($result->regular) : null,
            'badge' => $active ? 'Етикет: '.$result->badge.' · Спестявате '.Money::format($result->savings) : null,
        ];
    }

    /** "15" or "12,5" percent → 1500 / 1250 basis points; "10,00" euro → 1000 cents. Null when not a number. */
    public static function parseValue(string $input): ?int
    {
        try {
            return Money::fromDecimalString($input);
        } catch (InvalidArgumentException) {
            return null;
        }
    }

    /** Basis points as the admin types them: 1500 → "15", 1250 → "12,5". */
    public static function percentText(int $basisPoints): string
    {
        return rtrim(rtrim(Money::toDecimalString($basisPoints), '0'), ',');
    }

    private static function date(mixed $value): ?string
    {
        return is_string($value) && $value !== '' ? $value : null;
    }
}
