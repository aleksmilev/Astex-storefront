<?php

namespace App\Support;

use InvalidArgumentException;

/**
 * Money helpers. Amounts are integer EUR cents, excluding VAT, everywhere (general plan section 5).
 * Floats are never stored or returned. Port of eur/toCents/fromCents in demo/cms-core.js (lines 27-32).
 */
final class Money
{
    /**
     * round($x * $num / $den), halves away from zero, in integer math (no float drift).
     * For non-negative values this equals JavaScript's Math.round.
     */
    public static function mulDiv(int $x, int $num, int $den): int
    {
        $product = $x * $num;
        $half = intdiv($den, 2);

        return $product >= 0
            ? intdiv($product + $half, $den)
            : -intdiv(-$product + $half, $den);
    }

    /**
     * Parse user input like "12,5", " 1 049.99 " into cents. Comma or dot is the decimal separator,
     * all whitespace is ignored, extra decimals are rounded half away from zero.
     *
     * @throws InvalidArgumentException when the text is not a number
     */
    public static function fromDecimalString(string $value): int
    {
        $clean = preg_replace('/\s+/u', '', $value) ?? '';

        if (! preg_match('/^([+-]?)(\d+)(?:[.,](\d+))?$/', $clean, $m)) {
            throw new InvalidArgumentException('Not a valid decimal amount.');
        }

        $fraction = $m[3] ?? '';
        $cents = ((int) $m[2]) * 100 + (int) str_pad(substr($fraction, 0, 2), 2, '0');

        if (strlen($fraction) > 2 && (int) $fraction[2] >= 5) {
            $cents++;
        }

        return $m[1] === '-' ? -$cents : $cents;
    }

    /** 1250 => "12,50" (the admin input format). */
    public static function toDecimalString(int $cents): string
    {
        $sign = $cents < 0 ? '-' : '';
        $abs = abs($cents);

        return $sign.intdiv($abs, 100).','.str_pad((string) ($abs % 100), 2, '0', STR_PAD_LEFT);
    }

    /**
     * Display format: "689,00 €", "1 049,00 €". The thousands separator is a plain space (U+0020),
     * like the demo. NumberFormatter is avoided on purpose: ICU bg-BG emits other space characters
     * and does not group 4-digit numbers.
     */
    public static function format(int $cents): string
    {
        $abs = abs($cents);

        return ($cents < 0 ? '-' : '')
            .number_format(intdiv($abs, 100), 0, '', ' ')
            .','.str_pad((string) ($abs % 100), 2, '0', STR_PAD_LEFT).' €';
    }

    /** Price including VAT, rounded half away from zero. Matches Math.round(ex * 1.2). */
    public static function incVat(int $exCents, ?int $rateBp = null): int
    {
        return self::mulDiv($exCents, 10000 + ($rateBp ?? (int) config('shop.vat_rate_bp')), 10000);
    }

    /**
     * The API money shape.
     *
     * @return array{ex_vat: int, inc_vat: int}
     */
    public static function json(int $exCents): array
    {
        return ['ex_vat' => $exCents, 'inc_vat' => self::incVat($exCents)];
    }
}
