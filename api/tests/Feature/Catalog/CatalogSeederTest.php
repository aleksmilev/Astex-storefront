<?php

namespace Tests\Feature\Catalog;

use App\Enums\CategoryKind;
use App\Models\Brand;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\CategoryGroup;
use App\Models\Pack;
use App\Models\Product;
use App\Models\ProductImage;
use App\Services\Catalog\CatalogCacheVersion;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\PackSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CatalogSeederTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
    }

    /** Seeding is slow (images and WebP variants), so the read-only checks share one seeded database. */
    public function test_the_seeded_catalog_matches_the_demo(): void
    {
        $this->seed(CatalogSeeder::class);
        $this->seed(PackSeeder::class);

        $this->it_seeds_the_demo_structure();
        $this->legacy_promos_are_converted_to_percent_rules();
        $this->stock_flags();
        $this->ax_1001_matches_the_static_product_page();
        $this->laptop_facet_values_are_exact();
        $this->only_the_three_laptop_attributes_are_filterable();
        $this->other_categories_have_the_documented_values();
        $this->every_product_has_a_main_image_with_three_variants();
        $this->packs();
        $this->complements_follow_the_demo_map();
        $this->search_vector_is_filled_by_the_seed();
    }

    public function test_running_the_seeders_twice_changes_nothing(): void
    {
        $this->seed(CatalogSeeder::class);
        $this->seed(PackSeeder::class);
        $before = $this->counts();
        $updated = Product::orderBy('id')->pluck('updated_at', 'id')->map->format('c')->all();
        $files = Storage::disk('public')->allFiles();
        $version = app(CatalogCacheVersion::class)->current();

        $this->seed(CatalogSeeder::class);
        $this->seed(PackSeeder::class);

        $this->assertSame($before, $this->counts());
        $this->assertSame($updated, Product::orderBy('id')->pluck('updated_at', 'id')->map->format('c')->all());
        $this->assertSame($files, Storage::disk('public')->allFiles());
        $this->assertGreaterThan($version, app(CatalogCacheVersion::class)->current(), 'seeding tells the public caches');
    }

    private function product(string $sku): Product
    {
        return Product::query()->where('sku', $sku)->firstOrFail();
    }

    private function counts(): array
    {
        return [
            CategoryGroup::count(), Category::count(), CategoryAttribute::count(), Brand::count(), Product::count(),
            ProductImage::count(), Pack::count(), DB::table('product_option_groups')->count(),
            DB::table('product_option_choices')->count(), DB::table('category_complements')->count(),
            count(Storage::disk('public')->allFiles()),
        ];
    }

    private function it_seeds_the_demo_structure(): void
    {
        $this->assertSame(3, CategoryGroup::count());
        $this->assertSame(12, Category::count());
        $this->assertSame(2, Category::where('kind', CategoryKind::Page)->count());
        $this->assertSame(12, Brand::count());
        $this->assertSame(34, Product::count());
        $this->assertSame(3, Pack::count());
        $this->assertSame(34, Product::visible()->count());

        $this->assertSame(
            ['laptopi', 'nastolni-kompyutri', 'monitori', 'printeri-i-mfu', 'periferiya-i-aksesoari', 'sarvari-i-storidzh',
                'mrezhovo-oborudvane', 'ups-i-zahranvane', 'sigurnost-i-arhivirane', 'softuer-i-litsenzi', 'izrabotka-na-saitove', 'uslugi-i-poddrazhka'],
            Category::ordered()->pluck('categories.slug')->all(),
        );
        $this->assertSame(['Компютри и периферия', 'ИТ инфраструктура', 'Софтуер и услуги'], CategoryGroup::ordered()->pluck('name')->all());

        $web = Category::where('slug', 'izrabotka-na-saitove')->first();
        $this->assertSame('/izrabotka-na-saitove', $web->link());
        $this->assertSame('/info/uslugi-i-poddrazhka', Category::where('slug', 'uslugi-i-poddrazhka')->first()->link());
        $this->assertSame('web', $web->icon);
        $this->assertSame('Бизнес лаптопи с фактура, гаранция и цена за количество.', Category::where('slug', 'laptopi')->value('description'));
        $this->assertSame('tp-link', Brand::where('name', 'TP-Link')->value('slug'));
    }

    private function legacy_promos_are_converted_to_percent_rules(): void
    {
        $p = $this->product('AX-1009');
        $this->assertSame(13900, $p->price_cents);
        $this->assertSame(1500, $p->discount_value);
        $this->assertTrue($p->legacy_promo);
        $this->assertSame(11815, $p->price()->selling);
        $this->assertSame('−15%', $p->price()->badge);

        $p = $this->product('AX-1012');
        $this->assertSame((int) round(31.2 / 0.85 * 100), $p->price_cents);
        $this->assertSame(3671, $p->price_cents);
        $this->assertSame(3120, $p->price()->selling);

        $this->assertSame(
            ['AX-1009', 'AX-1010', 'AX-1011', 'AX-1012', 'AX-1018'],
            Product::where('legacy_promo', true)->orderBy('sku')->pluck('sku')->all(),
        );
        // Every promo seeds back to the exact demo price.
        foreach (['AX-1009' => 11815, 'AX-1010' => 8415, 'AX-1011' => 14310, 'AX-1012' => 3120, 'AX-1018' => 58410] as $sku => $selling) {
            $this->assertSame($selling, $this->product($sku)->price()->selling, $sku);
        }
        $this->assertNull($this->product('AX-1001')->discount_kind);
        $this->assertSame(5, Product::promoActive()->count());
    }

    private function stock_flags(): void
    {
        $this->assertSame(['AX-1008', 'AX-1099'], Product::where('in_stock', false)->orderBy('sku')->pluck('sku')->all());
    }

    private function ax_1001_matches_the_static_product_page(): void
    {
        $p = $this->product('AX-1001');

        $this->assertSame(68900, $p->price()->selling);
        $this->assertSame('lenovo-thinkpad-e16-gen-2-16-ax-1001', $p->slug);
        $this->assertSame('36 месеца', $p->warranty);
        $this->assertStringStartsWith('Лаптоп за ежедневна офис работа', $p->description);
        $this->assertCount(2, explode("\n\n", $p->description));
        $this->assertSame('Lenovo', $p->brand->name);

        $groups = $p->optionGroups()->with('choices')->get();
        $this->assertSame(['Памет (RAM)', 'Диск'], $groups->pluck('label')->all());
        $this->assertSame([0, 7000], $groups[0]->choices->pluck('extra_cents')->all());
        $this->assertSame([0, 6000], $groups[1]->choices->pluck('extra_cents')->all());
        $this->assertSame(2, DB::table('product_option_groups')->count());

        $values = $p->attribute_values;
        $this->assertSame(['value' => 'Core Ultra 5', 'display' => 'Intel Core Ultra 5 125U'], $values['cpu']);
        $this->assertSame(['value' => '16"', 'display' => '16" WUXGA, IPS, матов'], $values['screen_in']);
        $this->assertSame('1,81 кг', $values['weight']);
        $this->assertSame('Вградена', $values['graphics']);

        // The grouped spec table can be rebuilt from the definitions.
        $defs = Category::where('slug', 'laptopi')->first()->attributeDefinitions()->get();
        $this->assertSame(['Основни', 'Свързаност и корпус'], $defs->pluck('spec_group')->unique()->values()->all());
        $cpu = $defs->firstWhere('key', 'cpu');
        $this->assertSame('Intel Core Ultra 5 125U', $cpu->formatValue($values['cpu']));
    }

    private function laptop_facet_values_are_exact(): void
    {
        $expected = [
            'AX-1001' => ['Core Ultra 5', 16, '16"', 'Windows 11 Pro'],
            'AX-1002' => ['Core Ultra 5', 16, '14"', 'Windows 11 Pro'],
            'AX-1013' => ['Core i3', 8, '15,6"', 'Без ОС'],
            'AX-1014' => ['Core i5', 16, '14"', 'Windows 11 Pro'],
            'AX-1015' => ['Core i5', 16, '16"', 'Windows 11 Pro'],
            'AX-1016' => ['Core Ultra 7', 16, '16"', 'Windows 11 Pro'],
            'AX-1017' => ['Core Ultra 5', 16, '14"', null],
            'AX-1018' => ['Core i5', 8, '15,6"', 'Windows 11 Pro'],
            'AX-1099' => ['Core i5', 32, '14"', 'Windows 11 Pro'],
        ];

        foreach ($expected as $sku => [$cpu, $ram, $screen, $os]) {
            $v = $this->product($sku)->attribute_values;
            $this->assertSame($cpu, CategoryAttribute::rawValue($v['cpu']), "$sku cpu");
            $this->assertSame($ram, CategoryAttribute::rawValue($v['ram_gb']), "$sku ram");
            $this->assertSame($screen, CategoryAttribute::rawValue($v['screen_in']), "$sku screen");
            $this->assertSame($os, $v['os'] ?? null, "$sku os");
        }

        $this->assertSame(9, Product::whereHas('category', fn ($q) => $q->where('slug', 'laptopi'))->count());
    }

    private function only_the_three_laptop_attributes_are_filterable(): void
    {
        $filterable = CategoryAttribute::where('is_filterable', true)->with('category')->get();

        $this->assertSame(['cpu', 'ram_gb', 'screen_in'], $filterable->pluck('key')->all());
        $this->assertSame(['laptopi'], $filterable->pluck('category.slug')->unique()->values()->all());
        $this->assertSame(11, Category::where('slug', 'laptopi')->first()->attributeDefinitions()->count());
    }

    private function other_categories_have_the_documented_values(): void
    {
        $this->assertSame('24"', $this->product('AX-1004')->attribute_values['screen_in']);
        $this->assertSame(100, $this->product('AX-1004')->attribute_values['refresh_hz']);
        $this->assertSame(950, $this->product('AX-1010')->attribute_values['va']);
        $this->assertTrue($this->product('AX-1010')->attribute_values['avr']);
        $this->assertSame(2, $this->product('AX-1102')->attribute_values['set_qty']);

        // Every key used by a product exists as a definition of its category.
        foreach (Product::with('category.attributeDefinitions')->get() as $p) {
            $keys = $p->category->attributeDefinitions->pluck('key')->all();
            foreach (array_keys($p->attribute_values) as $key) {
                $this->assertContains($key, $keys, "{$p->sku}: unknown attribute $key");
            }
        }
    }

    private function every_product_has_a_main_image_with_three_variants(): void
    {
        foreach (Product::with('images')->get() as $p) {
            $image = $p->mainImage();
            $this->assertNotNull($image, $p->sku);
            $this->assertSame(0, $image->position);
            $this->assertEqualsCanonicalizing(['thumb', 'card', 'full'], array_keys($image->variants), $p->sku);
            foreach ($image->variants as $file) {
                Storage::disk('public')->assertExists($file);
            }
            $this->assertNotEmpty($image->alt);
        }
        $this->assertSame('Lenovo ThinkPad E16 Gen 2 16"', $this->product('AX-1001')->mainImage()->alt);
    }

    private function packs(): void
    {
        $packs = Pack::visible()->ordered()->get();

        $this->assertSame(['Офис пакет Старт', 'Офис пакет Екип', 'Офис пакет Офис'], $packs->pluck('name')->all());
        $this->assertSame([1, 2, 3], $packs->pluck('position')->all());
        $this->assertSame(['Старт', 'Екип', 'Офис'], $packs->pluck('title')->all());
        $this->assertSame('5 работни места', $packs[0]->seats);
        $this->assertCount(5, $packs[0]->items);
        $this->assertSame('Цена според избраната конфигурация', $packs[0]->note);
        foreach ($packs as $pack) {
            $this->assertCount(3, $pack->image_variants);
            Storage::disk('public')->assertExists($pack->image_variants['card']);
            $this->assertStringEndsWith('-card.webp', $pack->imageUrl());
        }
    }

    private function complements_follow_the_demo_map(): void
    {
        $names = fn (string $cat) => Category::where('name', $cat)->first()->complements->pluck('name')->all();

        $this->assertSame(['Монитори', 'Периферия и аксесоари', 'Софтуер и лицензи'], $names('Лаптопи'));
        $this->assertSame(['Настолни компютри', 'Периферия и аксесоари'], $names('Монитори'));
        $this->assertSame(['Мрежово оборудване'], $names('Принтери и МФУ'));
        $this->assertSame(['Сървъри и сторидж', 'Софтуер и лицензи'], $names('Сигурност и архивиране'));
        $this->assertSame(21, DB::table('category_complements')->count());
        $this->assertSame([], $names('Изработка на сайтове'));
    }

    private function search_vector_is_filled_by_the_seed(): void
    {
        $hit = fn (string $q) => DB::table('products')
            ->whereRaw("search_vector @@ plainto_tsquery('simple', astex_unaccent(lower(?)))", [$q])
            ->orderBy('sku')->pluck('sku')->all();

        $this->assertSame(['AX-1001', 'AX-1016'], $hit('thinkpad'));
        $this->assertSame(['AX-1001'], $hit('ax 1001'));
        $this->assertContains('AX-1004', $hit('dell'));
        $this->assertNotContains('AX-1001', $hit('dell'));
    }
}
