<?php

namespace Database\Seeders;

use App\Enums\AttributeType;
use App\Enums\CategoryKind;
use App\Enums\DiscountDisplay;
use App\Enums\DiscountKind;
use App\Jobs\GenerateImageVariants;
use App\Models\Brand;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\CategoryGroup;
use App\Models\Product;
use App\Models\ProductImage;
use App\Services\Catalog\CatalogCacheVersion;
use App\Services\Catalog\Slugger;
use App\Services\Media\ImageStorage;
use App\Services\Pricing\Discount;
use App\Services\Pricing\PriceCalculator;
use Illuminate\Database\Seeder;

/**
 * The demo catalog in the real schema: groups, categories, attributes, complements, brands, products,
 * options and images. Idempotent: every step looks rows up by a natural key, so a second run changes nothing.
 * Source data: database/seeders/data/demo-catalog.json (see export-demo-catalog.mjs).
 */
class CatalogSeeder extends Seeder
{
    private const GROUPS = ['Компютри и периферия', 'ИТ инфраструктура', 'Софтуер и услуги'];

    /** name => [group, slug, icon, kind, page_path] in menu order (MEGA_ORDER). */
    private const CATEGORIES = [
        'Лаптопи' => [0, 'laptopi', 'laptop'],
        'Настолни компютри' => [0, 'nastolni-kompyutri', 'desktop'],
        'Монитори' => [0, 'monitori', 'monitor'],
        'Принтери и МФУ' => [0, 'printeri-i-mfu', 'printer'],
        'Периферия и аксесоари' => [0, 'periferiya-i-aksesoari', 'peripherals'],
        'Сървъри и сторидж' => [1, 'sarvari-i-storidzh', 'server'],
        'Мрежово оборудване' => [1, 'mrezhovo-oborudvane', 'network'],
        'UPS и захранване' => [1, 'ups-i-zahranvane', 'ups'],
        'Сигурност и архивиране' => [1, 'sigurnost-i-arhivirane', 'security'],
        'Софтуер и лицензи' => [2, 'softuer-i-litsenzi', 'software'],
        'Изработка на сайтове' => [2, 'izrabotka-na-saitove', 'web', '/izrabotka-na-saitove'],
        'Услуги и поддръжка' => [2, 'uslugi-i-poddrazhka', 'services', '/info/uslugi-i-poddrazhka'],
    ];

    private const DESCRIPTIONS = [
        'Лаптопи' => 'Бизнес лаптопи с фактура, гаранция и цена за количество.',
    ];

    /** "Подходящи допълнения" map from demo/prototype.js lines 59-61, in display order. */
    private const COMPLEMENTS = [
        'Лаптопи' => ['Монитори', 'Периферия и аксесоари', 'Софтуер и лицензи'],
        'Настолни компютри' => ['Монитори', 'Периферия и аксесоари', 'UPS и захранване'],
        'Монитори' => ['Настолни компютри', 'Периферия и аксесоари'],
        'Сървъри и сторидж' => ['UPS и захранване', 'Мрежово оборудване'],
        'Мрежово оборудване' => ['Сървъри и сторидж', 'UPS и захранване'],
        'Принтери и МФУ' => ['Мрежово оборудване'],
        'Периферия и аксесоари' => ['Лаптопи', 'Настолни компютри'],
        'UPS и захранване' => ['Сървъри и сторидж', 'Настолни компютри'],
        'Софтуер и лицензи' => ['Сигурност и архивиране', 'Лаптопи'],
        'Сигурност и архивиране' => ['Сървъри и сторидж', 'Софтуер и лицензи'],
    ];

    private const MAIN = 'Основни';

    private const CONNECTIVITY = 'Свързаност и корпус';

    /**
     * Attribute definitions per category: key => [label, type, unit, filterable, spec group].
     * Only the three laptop attributes are filterable, like the demo's facets.
     */
    private const ATTRIBUTES = [
        'Лаптопи' => [
            'cpu' => ['Процесор', 'enum', null, true],
            'ram_gb' => ['Памет (RAM)', 'number', 'GB', true],
            'storage' => ['Диск', 'text'],
            'screen_in' => ['Екран', 'enum', null, true],
            'graphics' => ['Графика', 'text'],
            'os' => ['Операционна система', 'enum'],
            'wireless' => ['Безжична връзка', 'text', null, false, self::CONNECTIVITY],
            'ports' => ['Портове', 'text', null, false, self::CONNECTIVITY],
            'camera' => ['Камера', 'text', null, false, self::CONNECTIVITY],
            'keyboard' => ['Клавиатура', 'text', null, false, self::CONNECTIVITY],
            'weight' => ['Тегло', 'text', null, false, self::CONNECTIVITY],
        ],
        'Настолни компютри' => [
            'cpu' => ['Процесор', 'enum'],
            'ram_gb' => ['Памет (RAM)', 'number', 'GB'],
            'storage' => ['Диск', 'text'],
            'os' => ['Операционна система', 'enum'],
        ],
        'Монитори' => [
            'screen_in' => ['Размер', 'enum'],
            'resolution' => ['Резолюция', 'enum'],
            'refresh_hz' => ['Честота', 'number', 'Hz'],
            'panel' => ['Матрица', 'text'],
            'inputs' => ['Входове', 'text'],
            'set_qty' => ['Брой в комплекта', 'number', 'бр.'],
        ],
        'Принтери и МФУ' => [
            'type' => ['Тип', 'text'],
            'speed_ppm' => ['Скорост', 'number', 'стр./мин'],
            'duplex' => ['Двустранен печат', 'boolean'],
            'connectivity' => ['Свързаност', 'text'],
        ],
        'Мрежово оборудване' => [
            'type' => ['Тип', 'enum'],
            'wifi' => ['Wi-Fi стандарт', 'text'],
            'ports' => ['Портове', 'text'],
            'set_qty' => ['Брой в комплекта', 'number', 'бр.'],
        ],
        'Сървъри и сторидж' => [
            'bays' => ['Гнезда за дискове', 'number'],
            'ram_gb' => ['Памет', 'number', 'GB'],
            'lan' => ['Мрежа', 'text'],
            'capacity_tb' => ['Капацитет', 'number', 'TB'],
        ],
        'Периферия и аксесоари' => [
            'type' => ['Тип', 'enum'],
            'connection' => ['Свързване', 'text'],
            'set_qty' => ['Брой в комплекта', 'number', 'бр.'],
        ],
        'UPS и захранване' => [
            'va' => ['Мощност', 'number', 'VA'],
            'watts' => ['Мощност (W)', 'number', 'W'],
            'avr' => ['AVR', 'boolean'],
            'set_qty' => ['Брой в комплекта', 'number', 'бр.'],
        ],
        'Сигурност и архивиране' => [
            'license_term' => ['Срок на лиценза', 'text'],
            'devices' => ['Устройства', 'number'],
            'capacity_tb' => ['Капацитет', 'number', 'TB'],
        ],
        'Софтуер и лицензи' => [
            'license_term' => ['Срок на лиценза', 'text'],
            'users_or_devices' => ['Потребители / устройства', 'text'],
            'includes' => ['Включва', 'text'],
        ],
    ];

    private const BRANDS = ['Lenovo', 'HP', 'Acer', 'Dell', 'ASUS', 'Brother', 'TP-Link', 'Synology', 'APC', 'Logitech', 'Microsoft', 'Bitdefender'];

    private const WIN = 'Windows 11 Pro';

    /**
     * Attribute values per SKU, written out by hand (no parsing of the spec text). Values are a scalar or
     * ['value' => …, 'display' => …]. The laptop facets (cpu, ram_gb, screen_in) must stay exact.
     */
    private static function attributeValues(): array
    {
        $cpu = fn (string $value, ?string $display = null) => $display ? ['value' => $value, 'display' => $display] : $value;

        return [
            'AX-1001' => [
                'cpu' => $cpu('Core Ultra 5', 'Intel Core Ultra 5 125U'),
                'ram_gb' => ['value' => 16, 'display' => '16 GB, по избор 32 GB'],
                'storage' => '512 GB SSD, по избор 1 TB',
                'screen_in' => ['value' => '16"', 'display' => '16" WUXGA, IPS, матов'],
                'graphics' => 'Вградена',
                'os' => self::WIN,
                'wireless' => 'Wi-Fi 6 и Bluetooth',
                'ports' => 'USB-C, 2 × USB-A, HDMI, RJ-45, аудио',
                'camera' => 'HD с капаче за поверителност',
                'keyboard' => 'Кирилица по БДС, цифров блок',
                'weight' => '1,81 кг',
            ],
            'AX-1002' => ['cpu' => $cpu('Core Ultra 5', 'Core Ultra 5 125U'), 'ram_gb' => 16, 'storage' => '512 GB SSD', 'screen_in' => '14"', 'os' => self::WIN],
            'AX-1013' => ['cpu' => 'Core i3', 'ram_gb' => 8, 'storage' => '256 GB SSD', 'screen_in' => '15,6"', 'os' => 'Без ОС'],
            'AX-1014' => ['cpu' => $cpu('Core i5', 'Core i5-1335U'), 'ram_gb' => 16, 'storage' => '512 GB SSD', 'screen_in' => '14"', 'os' => self::WIN],
            'AX-1015' => ['cpu' => 'Core i5', 'ram_gb' => 16, 'storage' => '512 GB SSD', 'screen_in' => '16"', 'os' => self::WIN],
            'AX-1016' => ['cpu' => 'Core Ultra 7', 'ram_gb' => 16, 'storage' => '1 TB SSD', 'screen_in' => '16"', 'os' => self::WIN],
            'AX-1017' => ['cpu' => 'Core Ultra 5', 'ram_gb' => 16, 'storage' => '512 GB SSD', 'screen_in' => '14"'],
            'AX-1018' => ['cpu' => 'Core i5', 'ram_gb' => 8, 'storage' => '512 GB SSD', 'screen_in' => '15,6"', 'os' => self::WIN],
            'AX-1099' => ['cpu' => 'Core i5', 'ram_gb' => 32, 'storage' => '1 TB SSD', 'screen_in' => '14"', 'os' => self::WIN],

            'AX-1003' => ['cpu' => 'Core i5-13400T', 'ram_gb' => 16, 'storage' => '512 GB SSD', 'os' => self::WIN],
            'AX-1101' => ['cpu' => 'Core i7', 'ram_gb' => 32, 'storage' => '1 TB SSD', 'os' => self::WIN],

            'AX-1004' => ['screen_in' => '24"', 'resolution' => '1920 × 1080', 'refresh_hz' => 100, 'panel' => 'IPS', 'inputs' => 'HDMI, DisplayPort, USB хъб'],
            'AX-1005' => ['screen_in' => '27"', 'resolution' => '2560 × 1440', 'panel' => 'IPS', 'inputs' => 'USB-C 90 W, DisplayPort'],
            'AX-1102' => ['screen_in' => '24"', 'resolution' => '1920 × 1080', 'refresh_hz' => 100, 'panel' => 'IPS', 'set_qty' => 2],
            'AX-1103' => ['screen_in' => '27"', 'resolution' => '2560 × 1440', 'inputs' => 'USB-C 90 W, Ethernet', 'set_qty' => 2],

            'AX-1006' => ['type' => 'МФУ', 'speed_ppm' => 34, 'duplex' => true, 'connectivity' => 'LAN, Wi-Fi'],
            'AX-1104' => ['type' => 'Лазерно МФУ', 'duplex' => true],

            'AX-1007' => ['type' => 'Wi-Fi рутер', 'wifi' => 'Wi-Fi 6', 'ports' => '4 × Gigabit LAN, USB 3.0'],
            'AX-1011' => ['type' => 'Суич', 'ports' => '24 × Gigabit Ethernet'],
            'AX-1105' => ['type' => 'Wi-Fi рутер', 'wifi' => 'Wi-Fi 6', 'ports' => '4 × Gigabit LAN', 'set_qty' => 2],
            'AX-1108' => ['type' => 'Суич', 'ports' => '24 × Gigabit Ethernet', 'set_qty' => 2],

            'AX-1008' => ['bays' => 2, 'ram_gb' => 2, 'lan' => '2 × GbE'],
            'AX-1106' => ['bays' => 2, 'lan' => '2 × GbE', 'capacity_tb' => 8],

            'AX-1009' => ['type' => 'Докинг станция', 'connection' => 'USB-C'],
            'AX-1012' => ['type' => 'Клавиатура и мишка', 'connection' => 'Безжична, USB приемник'],
            'AX-1109' => ['type' => 'Докинг станция', 'connection' => 'USB-C', 'set_qty' => 5],
            'AX-1111' => ['type' => 'Клавиатура и мишка', 'connection' => 'USB', 'set_qty' => 5],

            'AX-1010' => ['va' => 950, 'watts' => 520, 'avr' => true],
            'AX-1110' => ['va' => 950, 'avr' => true, 'set_qty' => 2],

            'AX-1107' => ['capacity_tb' => 16],
            'AX-1114' => ['license_term' => 'Годишен лиценз', 'devices' => 5],

            'AX-1112' => ['license_term' => 'Годишен лиценз', 'users_or_devices' => '1 потребител', 'includes' => 'Office, Teams, Exchange'],
            'AX-1113' => ['license_term' => 'Годишен абонамент', 'users_or_devices' => '5 потребители'],
            'AX-1115' => ['license_term' => 'Годишен лиценз', 'users_or_devices' => '10 устройства', 'includes' => 'Защита на крайни точки'],
        ];
    }

    /** AX-1001's description: the two paragraphs of the static demo/product.html. */
    private const AX_1001_DESCRIPTION = "Лаптоп за ежедневна офис работа: документи, таблици, видеоразговори и няколко отворени приложения едновременно. Идва с Windows 11 Pro и е готов за включване във фирмен домейн.\n\nПри поръчка на няколко бройки можем да ги доставим с инсталирани програми и настроени потребители.";

    private const LEGACY_PROMO_BP = 1500;

    public function run(): void
    {
        $fixture = json_decode(file_get_contents(__DIR__.'/data/demo-catalog.json'), true, flags: JSON_THROW_ON_ERROR);

        $categories = $this->seedStructure();
        $brands = $this->seedBrands();
        $this->seedProducts($fixture, $categories, $brands);

        // Seeding runs without model events, so tell the public caches explicitly.
        app(CatalogCacheVersion::class)->bump();
    }

    /** @return array<string, Category> keyed by name */
    private function seedStructure(): array
    {
        $groups = [];
        foreach (self::GROUPS as $i => $name) {
            $groups[] = CategoryGroup::updateOrCreate(['name' => $name], ['position' => $i + 1]);
        }

        $categories = [];
        $position = [];
        foreach (self::CATEGORIES as $name => $def) {
            [$group, $slug, $icon, $pagePath] = array_pad($def, 4, null);
            $position[$group] = ($position[$group] ?? 0) + 1;
            $categories[$name] = Category::updateOrCreate(['name' => $name], [
                'category_group_id' => $groups[$group]->id,
                'slug' => $slug,
                'icon' => $icon,
                'kind' => $pagePath ? CategoryKind::Page : CategoryKind::Listing,
                'page_path' => $pagePath,
                'description' => self::DESCRIPTIONS[$name] ?? null,
                'position' => $position[$group],
                'is_archived' => false,
            ]);
        }

        foreach (self::ATTRIBUTES as $categoryName => $defs) {
            $order = 0;
            foreach ($defs as $key => $def) {
                [$label, $type, $unit, $filterable, $specGroup] = array_pad($def, 5, null);
                CategoryAttribute::updateOrCreate(['category_id' => $categories[$categoryName]->id, 'key' => $key], [
                    'label' => $label,
                    'type' => AttributeType::from($type),
                    'unit' => $unit,
                    'spec_group' => $specGroup ?? self::MAIN,
                    'is_filterable' => (bool) $filterable,
                    'position' => ++$order,
                ]);
            }
        }

        foreach (self::COMPLEMENTS as $categoryName => $complements) {
            $categories[$categoryName]->complements()->sync(
                collect($complements)->values()->mapWithKeys(fn (string $name, int $i) => [$categories[$name]->id => ['position' => $i + 1]])->all(),
            );
        }

        return $categories;
    }

    /** @return array<string, Brand> keyed by name */
    private function seedBrands(): array
    {
        $slugger = app(Slugger::class);
        $brands = [];

        foreach (self::BRANDS as $name) {
            $brands[$name] = Brand::updateOrCreate(['name' => $name], ['slug' => $slugger->slugify($name)]);
        }

        return $brands;
    }

    private function seedProducts(array $fixture, array $categories, array $brands): void
    {
        $slugger = app(Slugger::class);
        $values = self::attributeValues();

        foreach ($fixture['products'] as $row) {
            $sku = $row['sku'];
            [$priceCents, $discount] = $this->legacyPrice($row);

            $product = Product::query()->whereRaw('lower(sku) = ?', [strtolower($sku)])->first() ?? new Product(['sku' => $sku]);
            $product->fill([
                'slug' => $slugger->productSlug($row['name'], $sku),
                'name' => $row['name'],
                'brand_id' => $brands[$row['brand']]->id,
                'category_id' => $categories[$row['category']]->id,
                'description' => $sku === 'AX-1001' ? self::AX_1001_DESCRIPTION : $row['description'],
                'warranty' => $row['warranty'],
                'in_stock' => $row['in_stock'],
                'price_cents' => $priceCents,
                'discount_kind' => $discount ? DiscountKind::Percent : null,
                'discount_value' => $discount ? self::LEGACY_PROMO_BP : 0,
                'discount_display' => DiscountDisplay::Percent,
                'discount_starts_on' => null,
                'discount_ends_on' => null,
                'legacy_promo' => $discount,
                'spec_lines' => $row['spec_lines'],
                'attribute_values' => $values[$sku] ?? [],
                'is_archived' => false,
            ]);
            $product->save();

            $this->seedOptions($product, $fixture['options'][$sku] ?? []);
            $this->seedImage($product, $row);
        }
    }

    /**
     * Legacy promos (cms-core baseModel): the demo stored the discounted price. When a 15 % rule on
     * regular = round(price / 0.85) gives that price back, store the regular price and the rule.
     *
     * @return array{int, bool} [price_cents, hasLegacyDiscount]
     */
    private function legacyPrice(array $row): array
    {
        $cents = (int) round($row['price'] * 100);

        if (! $row['promo']) {
            return [$cents, false];
        }

        $regular = (int) round($row['price'] / 0.85 * 100);
        $selling = app(PriceCalculator::class)
            ->productPrice($regular, new Discount(DiscountKind::Percent, self::LEGACY_PROMO_BP), '2000-01-01')
            ->selling;

        return $selling === $cents ? [$regular, true] : [$cents, false];
    }

    private function seedOptions(Product $product, array $groups): void
    {
        if ($groups === [] || $product->optionGroups()->exists()) {
            return;
        }

        foreach ($groups as $g => $group) {
            $optionGroup = $product->optionGroups()->create(['label' => $group['label'], 'position' => $g + 1]);
            foreach ($group['choices'] as $c => $choice) {
                $optionGroup->choices()->create(['label' => $choice['label'], 'extra_cents' => $choice['extra_cents'], 'position' => $c + 1]);
            }
        }
    }

    private function seedImage(Product $product, array $row): void
    {
        if ($product->images()->exists()) {
            return;
        }

        $stored = app(ImageStorage::class)->store(database_path('seeders/assets/'.$row['image']), "products/{$product->id}");
        $image = ProductImage::create([
            'product_id' => $product->id,
            'path' => $stored->path,
            'alt' => $row['image_alt'],
            'width' => $stored->width,
            'height' => $stored->height,
            'position' => 0,
        ]);

        GenerateImageVariants::dispatchSync(ProductImage::class, $image->id);
    }
}
