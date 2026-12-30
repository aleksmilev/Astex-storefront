<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call([
            AdminSeeder::class,
            CatalogSeeder::class,
            PackSeeder::class,
            ContentAssetsSeeder::class,
            InfoPagesSeeder::class,
            HomeLayoutSeeder::class,
        ]);

        if (app()->environment('local')) {
            $this->call([CustomerSeeder::class, InquirySampleSeeder::class, DevOrdersSeeder::class]);
        }
    }
}
