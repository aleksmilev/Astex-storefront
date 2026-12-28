<?php

namespace Database\Seeders;

use App\Jobs\GenerateImageVariants;
use App\Models\Pack;
use App\Services\Catalog\CatalogCacheVersion;
use App\Services\Media\ImageStorage;
use Illuminate\Database\Seeder;

/** The three demo office packs (quote-only marketing cards), with images and WebP variants. Idempotent. */
class PackSeeder extends Seeder
{
    public function run(): void
    {
        $fixture = json_decode(file_get_contents(__DIR__.'/data/demo-catalog.json'), true, flags: JSON_THROW_ON_ERROR);

        foreach ($fixture['packs'] as $i => $row) {
            $pack = Pack::updateOrCreate(['name' => $row['name']], [
                'title' => $row['title'],
                'seats' => $row['seats'],
                'image_alt' => $row['image_alt'],
                'items' => $row['items'],
                'note' => $row['note'],
                'cta_label' => $row['cta_label'],
                'is_hidden' => false,
                'position' => $i + 1,
            ]);

            if (! $pack->image_path) {
                $stored = app(ImageStorage::class)->store(database_path('seeders/assets/'.$row['image']), "packs/{$pack->id}");
                $pack->update(['image_path' => $stored->path]);
            }

            GenerateImageVariants::dispatchSync(Pack::class, $pack->id, 'image_path', 'image_variants');
        }

        app(CatalogCacheVersion::class)->bump();
    }
}
