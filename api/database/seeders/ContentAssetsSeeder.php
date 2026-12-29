<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

/**
 * Copies the default images of the content registry (hero and info-block photos) onto the public disk,
 * where `ContentRegistry::defaults()` expects them. Idempotent.
 */
class ContentAssetsSeeder extends Seeder
{
    public function run(): void
    {
        $disk = Storage::disk(config('media.disk'));
        $dir = trim(config('content.default_images_dir'), '/');

        foreach (config('content.groups') as $group) {
            foreach ($group['images'] ?? [] as $slot) {
                $asset = $slot['default']['asset'];
                $source = database_path("seeders/assets/{$asset}");

                if (! $disk->exists("$dir/$asset")) {
                    $disk->put("$dir/$asset", file_get_contents($source));
                }
            }
        }
    }
}
