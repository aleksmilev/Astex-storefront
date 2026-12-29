<?php

namespace App\Services\Media;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Intervention\Image\Drivers\Gd\Driver as GdDriver;
use Intervention\Image\Format;
use Intervention\Image\ImageManager;
use RuntimeException;

/**
 * Stores original images on the public disk under content-hashed names (identical bytes give the same
 * path, which is the dedupe) and knows where their WebP variants live.
 */
class ImageStorage
{
    private ?ImageManager $manager = null;

    /** Shared GD image manager. EXIF orientation is applied on decode; GD re-encoding drops metadata. */
    public function manager(): ImageManager
    {
        return $this->manager ??= new ImageManager(new GdDriver);
    }

    /** @param  UploadedFile|string  $source  An uploaded file or an absolute path on disk. */
    public function store(UploadedFile|string $source, string $dir): StoredImage
    {
        $path = $source instanceof UploadedFile ? $source->getRealPath() : $source;
        $bytes = $path !== false && is_file($path) ? file_get_contents($path) : false;

        if ($bytes === false) {
            throw new RuntimeException('Image source is not readable.');
        }

        $mime = (new \finfo(FILEINFO_MIME_TYPE))->buffer($bytes);
        $ext = config('media.allowed')[$mime] ?? throw new RuntimeException("Unsupported image type: $mime");

        $image = $this->manager()->decodeBinary($bytes);
        $hash = substr(sha1($bytes), 0, 12);
        $target = trim($dir, '/')."/{$hash}.{$ext}";

        $disk = Storage::disk(config('media.disk'));
        if (! $disk->exists($target)) {
            $disk->put($target, $bytes);
        }

        // Dimensions as displayed: the decoder applies the EXIF orientation, and so do browsers.
        return new StoredImage($target, $image->width(), $image->height(), $hash);
    }

    /** Removes the original and its variants, ignoring files that are already gone. */
    public function delete(?string $path, ?array $variants = null): void
    {
        $files = array_filter([$path, ...array_values($variants ?? [])]);

        if ($files) {
            Storage::disk(config('media.disk'))->delete(array_values(array_unique($files)));
        }
    }

    public function url(?string $path): ?string
    {
        return $path ? Storage::disk(config('media.disk'))->url($path) : null;
    }

    /**
     * Where the variants of an original belong: `{dir}/{hash}-thumb.webp` and so on.
     *
     * @return array<string, string> variant name => path
     */
    public function variantsFor(string $originalPath): array
    {
        $info = pathinfo($originalPath);
        $base = ($info['dirname'] === '.' ? '' : $info['dirname'].'/').$info['filename'];

        return collect(config('media.variants'))
            ->mapWithKeys(fn (int $size, string $name) => [$name => "{$base}-{$name}.webp"])
            ->all();
    }

    /**
     * Writes the missing WebP variants of an original that is already on the disk. Idempotent: existing
     * files are kept. Returns the variant paths, or null when the original is gone.
     *
     * @return array<string, string>|null variant name => path
     */
    public function generateVariants(string $original): ?array
    {
        $disk = Storage::disk(config('media.disk'));

        if (! $disk->exists($original)) {
            return null;
        }

        $variants = $this->variantsFor($original);
        $bytes = null;

        foreach (config('media.variants') as $name => $size) {
            if ($disk->exists($variants[$name])) {
                continue;
            }

            $bytes ??= $disk->get($original);
            $encoded = $this->manager()->decodeBinary($bytes)
                ->scaleDown($size, $size)
                ->encodeUsingFormat(Format::WEBP, quality: config('media.webp_quality'));

            $disk->put($variants[$name], (string) $encoded);
        }

        return $variants;
    }
}
