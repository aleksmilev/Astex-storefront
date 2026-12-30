<?php

namespace App\Services\Inquiries;

use App\Models\Inquiry;
use Closure;
use RuntimeException;

/** Inquiry numbers: `RQ-` plus 7 random digits (1000000–9999999), unique. */
class InquiryNumberGenerator
{
    public const MAX_ATTEMPTS = 5;

    /** @var Closure(): int */
    private Closure $random;

    /** @param  (Closure(): int)|null  $random  Replaceable in tests to force collisions. */
    public function __construct(?Closure $random = null)
    {
        $this->random = $random ?? fn (): int => random_int(1000000, 9999999);
    }

    /** A number no inquiry has yet. Call inside the creating transaction; the unique index is the final guard. */
    public function generate(): string
    {
        for ($attempt = 0; $attempt < self::MAX_ATTEMPTS; $attempt++) {
            $number = config('shop.inquiry_prefix').($this->random)();

            if (! Inquiry::query()->where('number', $number)->exists()) {
                return $number;
            }
        }

        throw new RuntimeException('Не може да се генерира уникален номер на запитване.');
    }
}
