<?php

namespace App\Jobs;

use App\Services\Content\ContentCache;
use App\Services\Media\ImageStorage;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Foundation\Queue\Queueable;

/**
 * WebP variants for an image slot of the site content. Content entries hold a bare path, so this job takes the
 * path itself. Idempotent; bumps the content version so cached responses start listing the variants.
 */
class GenerateContentImageVariants implements ShouldQueue
{
    use Dispatchable, Queueable;

    public int $tries = 3;

    public function __construct(public string $path) {}

    public function handle(ImageStorage $images, ContentCache $cache): void
    {
        if ($images->generateVariants($this->path) !== null) {
            $cache->bump();
        }
    }
}
