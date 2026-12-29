<?php

namespace Tests\Support;

use Database\Seeders\CatalogSeeder;
use Database\Seeders\PackSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use PDO;

/**
 * Seeds the demo catalog (34 products, 3 packs) once per test class, outside the per-test transaction,
 * and truncates it again after the class. Seeding takes seconds, so doing it per test would be too slow.
 * Tests still run inside a rolled-back transaction, so anything a test changes is undone.
 */
trait SeedsDemoCatalog
{
    use RefreshDatabase {
        beginDatabaseTransaction as private beginBaseTransaction;
    }

    private static ?string $demoSeededFor = null;

    /** @var array<string, mixed> */
    private static array $demoDbConfig = [];

    private const DEMO_TABLES = [
        'slug_redirects', 'product_option_choices', 'product_option_groups', 'product_images', 'products',
        'category_attributes', 'category_complements', 'categories', 'category_groups', 'brands', 'packs',
    ];

    public function beginDatabaseTransaction(): void
    {
        if (self::$demoSeededFor !== static::class) {
            self::$demoDbConfig = config('database.connections.'.config('database.default'));
            self::truncateDemoTables();

            Storage::fake('public');
            $this->seed(CatalogSeeder::class);
            $this->seed(PackSeeder::class);

            self::$demoSeededFor = static::class;
        }

        $this->beginBaseTransaction();
    }

    public static function tearDownAfterClass(): void
    {
        if (self::$demoSeededFor === static::class) {
            self::truncateDemoTables();
            self::$demoSeededFor = null;
        }

        parent::tearDownAfterClass();
    }

    private static function truncateDemoTables(): void
    {
        $c = self::$demoDbConfig;
        $pdo = new PDO("pgsql:host={$c['host']};port={$c['port']};dbname={$c['database']}", $c['username'], $c['password']);
        $pdo->exec('TRUNCATE '.implode(', ', self::DEMO_TABLES).' RESTART IDENTITY CASCADE');
    }
}
