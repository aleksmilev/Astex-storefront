<?php

namespace App\Console\Commands;

use App\Models\ContentEntry;
use App\Models\InfoPage;
use App\Services\Media\ImageStorage;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Deletes site-content images that were uploaded but never saved (or were replaced): files under `content/`
 * older than a day that no content entry or info page uses. The registry's default assets are never touched.
 */
class PruneOrphanContentImagesCommand extends Command
{
    protected $signature = 'content:prune-images';

    protected $description = 'Delete uploaded content images older than 24 hours that nothing references';

    public function handle(ImageStorage $images): int
    {
        $disk = Storage::disk(config('media.disk'));

        $used = [];
        $paths = ContentEntry::query()->pluck('value')
            ->filter(fn ($v) => is_array($v) && isset($v['path']))
            ->map(fn (array $v) => $v['path'])
            ->merge(InfoPage::query()->whereNotNull('photo_path')->pluck('photo_path'));
        foreach ($paths as $path) {
            $used[$path] = true;
            foreach ($images->variantsFor($path) as $variant) {
                $used[$variant] = true;
            }
        }

        $cutoff = now()->subDay()->getTimestamp();
        $defaults = trim(config('content.default_images_dir'), '/').'/';
        $deleted = 0;

        foreach ($disk->files('content') as $file) {
            if (str_starts_with($file, $defaults) || isset($used[$file]) || $disk->lastModified($file) > $cutoff) {
                continue;
            }

            $disk->delete($file);
            $deleted++;
        }

        $this->info("Deleted $deleted orphaned content image file(s).");

        return self::SUCCESS;
    }
}
