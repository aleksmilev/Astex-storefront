<?php

namespace Tests\Unit\Pricing;

use App\Support\Money;
use InvalidArgumentException;
use Tests\TestCase;

class MoneyTest extends TestCase
{
    private static function fixture(string $key): array
    {
        return json_decode(file_get_contents(__DIR__.'/../../Fixtures/pricing-cases.json'), true)[$key];
    }

    public function test_format_uses_a_plain_space_thousands_separator(): void
    {
        foreach (self::fixture('format') as [$cents, $text]) {
            $this->assertSame($text, Money::format($cents));
        }

        $this->assertStringContainsString("\x20", Money::format(104900));
        $this->assertSame('-1,50 €', Money::format(-150));
    }

    public function test_inc_vat_rounds_half_up_without_float_drift(): void
    {
        foreach (self::fixture('inc_vat') as [$ex, $inc]) {
            $this->assertSame($inc, Money::incVat($ex), "ex $ex");
        }

        $this->assertSame(['ex_vat' => 68900, 'inc_vat' => 82680], Money::json(68900));
    }

    public function test_from_decimal_string(): void
    {
        $this->assertSame(1250, Money::fromDecimalString('12,5'));
        $this->assertSame(104999, Money::fromDecimalString(' 1 049.99 '));
        $this->assertSame(1001, Money::fromDecimalString('10.005'));
        $this->assertSame(1000, Money::fromDecimalString('10.004'));
        $this->assertSame(0, Money::fromDecimalString('0'));
        $this->assertSame(-250, Money::fromDecimalString('-2,5'));
    }

    public function test_from_decimal_string_rejects_garbage(): void
    {
        foreach (['abc', '', '1,2,3', '12e3', '1 2 x', ','] as $bad) {
            try {
                Money::fromDecimalString($bad);
                $this->fail("'$bad' should be rejected");
            } catch (InvalidArgumentException) {
                $this->addToAssertionCount(1);
            }
        }
    }

    public function test_to_decimal_string(): void
    {
        $this->assertSame('12,50', Money::toDecimalString(1250));
        $this->assertSame('0,05', Money::toDecimalString(5));
        $this->assertSame('1049,00', Money::toDecimalString(104900));
    }
}
