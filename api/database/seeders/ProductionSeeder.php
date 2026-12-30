<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * First-deploy data (segment 16, rule 29): category groups, categories, attributes, complements, the starting demo
 * catalog and packs (general plan §11.5), the content defaults and their images, info pages, home layout, and the first
 * admin from ADMIN_SEED_*. It never creates customers, orders, inquiries or subscribers.
 *
 * Run once: `docker compose run --rm php php artisan db:seed --class=ProductionSeeder --force`.
 * It refuses when any product exists, so a second run cannot duplicate or overwrite what the shop has edited.
 */
class ProductionSeeder extends Seeder
{
    public function run(): void
    {
        if (Product::query()->exists()) {
            throw new RuntimeException('ProductionSeeder работи само върху празна база: вече има продукти. Нищо не е променено.');
        }

        // Fail before anything is written when the admin cannot be created at the end.
        $password = (string) config('admin.seed.password');
        if (trim((string) config('admin.seed.email')) === '' || trim((string) config('admin.seed.name')) === '' || mb_strlen($password) < 12) {
            throw new RuntimeException('Задайте ADMIN_SEED_EMAIL, ADMIN_SEED_NAME и ADMIN_SEED_PASSWORD (поне 12 знака) преди първото зареждане.');
        }

        $this->call([
            CatalogSeeder::class,
            PackSeeder::class,
            ContentAssetsSeeder::class,
            InfoPagesSeeder::class,
            HomeLayoutSeeder::class,
            AdminSeeder::class,
        ]);
    }
}
