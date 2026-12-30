<?php

namespace Database\Seeders;

use App\Models\InfoPage;
use App\Services\Content\ContentCache;
use App\Services\Content\LegalDrafts;
use App\Services\Media\ImageStorage;
use Illuminate\Database\Seeder;

/**
 * The 12 info pages from database/seeders/data/info-pages.json (made once from demo/info-content.js, with the demo
 * wording rewritten and rich blocks removed). Creates missing pages only: re-running never overwrites admin edits.
 */
class InfoPagesSeeder extends Seeder
{
    public function run(): void
    {
        $rows = json_decode(file_get_contents(__DIR__.'/data/info-pages.json'), true, flags: JSON_THROW_ON_ERROR);
        $images = app(ImageStorage::class);

        foreach ($rows as $row) {
            if (InfoPage::query()->where('key', $row['key'])->exists()) {
                continue;
            }

            $photo = $row['photo']
                ? $images->store(database_path('seeders/assets/'.$row['photo']), 'info')->path
                : null;

            InfoPage::create([
                'key' => $row['key'],
                'slug' => $row['slug'],
                'title' => $row['title'],
                'lead' => $row['lead'],
                'photo_path' => $photo,
                'sections' => $row['sections'],
                'nav_group' => $row['nav_group'],
                'position' => $row['position'],
                'needs_legal_review' => $row['needs_legal_review'],
                'seed_hash' => LegalDrafts::hash($row['title'], $row['lead'], $row['sections']),
            ]);
        }

        app(ContentCache::class)->bump();
    }
}
