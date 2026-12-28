<?php

namespace Tests\Unit\Catalog;

use App\Services\Catalog\Slugger;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class SluggerTest extends TestCase
{
    /** @return array<string, array{string, string}> */
    public static function slugs(): array
    {
        return [
            'laptops' => ['Лаптопи', 'laptopi'],
            'servers' => ['Сървъри и сторидж', 'sarvari-i-storidzh'],
            'desktops' => ['Настолни компютри', 'nastolni-kompyutri'],
            'final ia' => ['Гаранция и сервиз', 'garantsia-i-serviz'],
            'sht' => ['Щастие', 'shtastie'],
            'uppercase' => ['ЛАПТОПИ', 'laptopi'],
            'ia only at word end' => ['Гаранциите', 'garantsiite'],
            'mixed' => ['Принтери и МФУ', 'printeri-i-mfu'],
            'quote and comma' => ['Acer Aspire 5 A515 15,6"', 'acer-aspire-5-a515-15-6'],
            'ya yu y' => ['Яйце юрган ь', 'yaytse-yurgan-y'],
            'symbols' => ['  --Hello, World!!  ', 'hello-world'],
            'empty' => ['""', ''],
        ];
    }

    #[DataProvider('slugs')]
    public function test_slugify(string $in, string $out): void
    {
        $this->assertSame($out, (new Slugger)->slugify($in));
    }

    public function test_product_slugs(): void
    {
        $s = new Slugger;

        $this->assertSame('lenovo-thinkpad-e16-gen-2-16-ax-1001', $s->productSlug('Lenovo ThinkPad E16 Gen 2 16"', 'AX-1001'));
        $this->assertSame('acer-aspire-5-a515-15-6-ax-1013', $s->productSlug('Acer Aspire 5 A515 15,6"', 'AX-1013'));
    }

    public function test_long_text_is_cut_at_a_dash_boundary(): void
    {
        $slug = (new Slugger)->slugify(str_repeat('abcdefghi ', 20));

        $this->assertLessThanOrEqual(120, strlen($slug));
        $this->assertStringEndsWith('abcdefghi', $slug);
        $this->assertStringEndsNotWith('-', $slug);
        // One long word is cut hard.
        $this->assertSame(120, strlen((new Slugger)->slugify(str_repeat('a', 300))));
    }
}
