<?php

namespace App\Services\Media;

/** An original saved by ImageStorage. `path` is relative to the public disk. */
final readonly class StoredImage
{
    public function __construct(
        public string $path,
        public int $width,
        public int $height,
        public string $hash,
    ) {}
}
