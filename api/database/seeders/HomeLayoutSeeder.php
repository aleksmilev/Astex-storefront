<?php

namespace Database\Seeders;

use App\Models\HomeProductListItem;
use App\Models\HomeSection;
use App\Models\Product;
use App\Services\Content\ContentCache;
use Illuminate\Database\Seeder;

/**
 * Default home layout: the 7 sections in the demo order (all visible), featured = AX-1001…AX-1008 and
 * popular = AX-1009…AX-1012. Never overwrites an admin's layout: missing sections are added, the lists only on the first run.
 */
class HomeLayoutSeeder extends Seeder
{
    private const LISTS = ['featured' => [1001, 1008], 'popular' => [1009, 1012]];

    public function run(): void
    {
        // Lists are seeded with the sections only: an admin may have emptied a list on purpose.
        $firstRun = ! HomeSection::query()->exists();

        foreach (array_keys(config('content.home_sections')) as $i => $key) {
            HomeSection::firstOrCreate(['key' => $key], ['position' => $i + 1, 'is_visible' => true]);
        }

        foreach (self::LISTS as $list => [$from, $to]) {
            if (! $firstRun) {
                continue;
            }

            $skus = array_map(fn (int $n) => "AX-$n", range($from, $to));
            $ids = Product::query()->whereIn('sku', $skus)->pluck('id', 'sku');

            foreach ($skus as $i => $sku) {
                if ($ids->has($sku)) {
                    HomeProductListItem::create(['list' => $list, 'product_id' => $ids[$sku], 'position' => $i + 1]);
                }
            }
        }

        app(ContentCache::class)->bump();
    }
}
