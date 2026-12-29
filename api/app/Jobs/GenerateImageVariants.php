<?php

namespace App\Jobs;

use App\Services\Catalog\CatalogCacheVersion;
use App\Services\Media\ImageStorage;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Foundation\Queue\Queueable;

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

        $variants = $images->generateVariants($original);

        if ($variants === null) {
            return;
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
