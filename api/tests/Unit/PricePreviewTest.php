<?php

namespace Tests\Unit;

use App\Filament\Support\PricePreview;
use Tests\TestCase;

class PricePreviewTest extends TestCase
{
    private function build(string $price, array $discount, string $today = '2026-06-15'): array
    {
        return PricePreview::build($price, $discount, $today);
    }

    public function test_an_active_percent_promotion(): void
    {
        $p = $this->build('810,59', ['on' => true, 'kind' => 'percent', 'value_input' => '15', 'display' => 'percent']);

        $this->assertSame('С ДДС: 972,71 €', $p['vat']);
        $this->assertSame('Активна промоция', $p['caption']);
        $this->assertSame('689,00 €', $p['now']);
        $this->assertSame('810,59 €', $p['regular']);
        $this->assertSame('Етикет: −15% · Спестявате 121,59 €', $p['badge']);
    }

    public function test_a_scheduled_promotion_starting_tomorrow(): void
    {
        $p = $this->build('100', ['on' => true, 'kind' => 'percent', 'value_input' => '10', 'starts_on' => '2026-06-16']);

        $this->assertSame('Планирана промоция · от 16.06.2026', $p['caption']);
        $this->assertSame('100,00 €', $p['now']);
        $this->assertNull($p['regular']);
    }

    public function test_an_expired_promotion_ending_yesterday(): void
    {
        $p = $this->build('100', ['on' => true, 'kind' => 'amount', 'value_input' => '5', 'ends_on' => '2026-06-14']);

        $this->assertSame('Изтекла промоция · до 14.06.2026', $p['caption']);
    }

    public function test_start_and_end_days_are_inclusive(): void
    {
        $d = ['on' => true, 'kind' => 'amount', 'value_input' => '5', 'starts_on' => '2026-06-15', 'ends_on' => '2026-06-15', 'display' => 'amount'];

        $p = $this->build('100', $d);

        $this->assertSame('Активна промоция', $p['caption']);
        $this->assertSame('Етикет: −5,00 € · Спестявате 5,00 €', $p['badge']);
    }

    public function test_no_discount_and_unparsable_input(): void
    {
        $this->assertSame('Няма активно намаление', $this->build('100', ['on' => false])['caption']);
        $this->assertNull($this->build('abc', ['on' => false])['vat']);

        $broken = $this->build('100', ['on' => true, 'kind' => 'percent', 'value_input' => 'x']);
        $this->assertSame('С ДДС: 120,00 €', $broken['vat']);
        $this->assertNull($broken['caption']);
    }

    public function test_discount_values_are_parsed_to_basis_points_and_back(): void
    {
        $this->assertSame(1500, PricePreview::parseValue('15'));
        $this->assertSame(1250, PricePreview::parseValue('12,5'));
        $this->assertSame(1000, PricePreview::parseValue('10,00'));
        $this->assertNull(PricePreview::parseValue(''));
        $this->assertSame('15', PricePreview::percentText(1500));
        $this->assertSame('12,5', PricePreview::percentText(1250));
        $this->assertSame('12,55', PricePreview::percentText(1255));
    }
}
