<?php

namespace App\Jobs;

use App\Services\Catalog\CatalogCacheVersion;
use App\Services\Media\ImageStorage;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Intervention\Image\Format;

/**
 * Creates the WebP variants (thumb/card/full) of one stored original and records them on the model.
 * Idempotent: existing files are kept, and a model whose image was replaced meanwhile is simply
 * processed for its current path.
 */
class GenerateImageVariants implements ShouldQueue
{
    use Dispatchable, Queueable;

    public int $tries = 3;

    /** @param  class-string<Model>  $modelClass */
    public function __construct(
        public string $modelClass,
        public int $id,
        public string $pathColumn = 'path',
        public string $variantsColumn = 'variants',
    ) {}

    public function handle(ImageStorage $images): void
    {
        $model = $this->modelClass::query()->find($this->id);
        $original = $model?->{$this->pathColumn};

        if (! $model || ! $original) {
            return;
        }

        $disk = Storage::disk(config('media.disk'));
        if (! $disk->exists($original)) {
            return;
        }

        $variants = $images->variantsFor($original);
        $bytes = null;

        foreach (config('media.variants') as $name => $size) {
            if ($disk->exists($variants[$name])) {
                continue;
            }

            $bytes ??= $disk->get($original);
            $encoded = $images->manager()->decodeBinary($bytes)
                ->scaleDown($size, $size)
                ->encodeUsingFormat(Format::WEBP, quality: config('media.webp_quality'));

            $disk->put($variants[$name], (string) $encoded);
        }

        // Loose comparison: jsonb does not keep key order.
        if ($model->{$this->variantsColumn} != $variants) {
            $model->{$this->variantsColumn} = $variants;
            // Quietly: observers must not re-dispatch or loop. Public caches learn about it below.
            $model->saveQuietly();
            app(CatalogCacheVersion::class)->bump();
        }
    }
}
