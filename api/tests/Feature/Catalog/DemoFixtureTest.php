<?php

namespace Tests\Feature\Catalog;

use PHPUnit\Framework\TestCase;

/** Guards the committed demo-catalog.json snapshot (made by export-demo-catalog.mjs). */
class DemoFixtureTest extends TestCase
{
    private static function fixture(): array
    {
        return json_decode(file_get_contents(__DIR__.'/../../../database/seeders/data/demo-catalog.json'), true, flags: JSON_THROW_ON_ERROR);
    }

    public function test_it_has_34_products_and_3_packs(): void
    {
        $data = self::fixture();

        $this->assertCount(34, $data['products']);
        $this->assertCount(3, $data['packs']);
        $this->assertSame(['pack-1', 'pack-2', 'pack-3'], array_column($data['packs'], 'key'));
    }

    public function test_every_image_file_exists_in_the_seeder_assets(): void
    {
        $data = self::fixture();
        $dir = __DIR__.'/../../../database/seeders/assets/';

        foreach ([...$data['products'], ...$data['packs']] as $row) {
            $this->assertNotSame('', $row['image']);
            $this->assertFileExists($dir.$row['image']);
        }
        $this->assertFileExists($dir.'web.jpg');
        $this->assertFileExists($dir.'software.png');
        $this->assertFileExists($dir.'README.md');
        $this->assertCount(22, array_diff(scandir($dir), ['.', '..', 'README.md']));
    }

    public function test_skus_are_unique_ignoring_case(): void
    {
        $skus = array_map('strtolower', array_column(self::fixture()['products'], 'sku'));

        $this->assertSame($skus, array_values(array_unique($skus)));
    }

    public function test_ax_1001_options(): void
    {
        $groups = self::fixture()['options']['AX-1001'];

        $this->assertCount(2, $groups);
        $this->assertSame(['Памет (RAM)', 'Диск'], array_column($groups, 'label'));
        foreach ($groups as $group) {
            $this->assertSame(0, $group['choices'][0]['extra_cents']);
        }
        $this->assertSame([0, 7000], array_column($groups[0]['choices'], 'extra_cents'));
        $this->assertSame([0, 6000], array_column($groups[1]['choices'], 'extra_cents'));
        $this->assertSame(['AX-1001'], array_keys(self::fixture()['options']));
    }

    public function test_the_markup_is_dropped_and_text_is_clean(): void
    {
        $json = file_get_contents(__DIR__.'/../../../database/seeders/data/demo-catalog.json');

        $this->assertStringNotContainsString('<article', $json);
        $this->assertStringNotContainsString('"markup"', $json);
        $this->assertStringNotContainsString('"photo"', $json);
        $this->assertStringNotContainsString('&quot;', $json);
        $this->assertDoesNotMatchRegularExpression('/<img|<li>|data-pack/', $json);
    }

    public function test_demo_values_the_seeder_relies_on(): void
    {
        $bySku = array_column(self::fixture()['products'], null, 'sku');

        $this->assertSame(['AX-1009', 'AX-1010', 'AX-1011', 'AX-1012', 'AX-1018'], array_keys(array_filter($bySku, fn ($p) => $p['promo'])));
        $this->assertSame(['AX-1008', 'AX-1099'], array_keys(array_filter($bySku, fn ($p) => ! $p['in_stock'])));
        $this->assertSame(118.15, (float) $bySku['AX-1009']['price']); // the discounted price; the seeder restores 139.00 as regular
        $this->assertSame(31.2, (float) $bySku['AX-1012']['price']);
        $this->assertSame(689.0, (float) $bySku['AX-1001']['price']);
        $this->assertSame(['Core Ultra 5 125U', '16 GB RAM', '512 GB SSD', 'Windows 11 Pro'], $bySku['AX-1001']['spec_lines']);
        foreach ($bySku as $p) {
            $this->assertStringNotContainsString(' · ', implode('|', $p['spec_lines']));
        }
        $this->assertCount(12, array_unique(array_column($bySku, 'brand')));
    }
}
