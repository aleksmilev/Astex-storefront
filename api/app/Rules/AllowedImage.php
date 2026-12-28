<?php

namespace App\Rules;

use App\Services\Media\ImageStorage;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\UploadedFile;
use Throwable;

/**
 * An upload must be a JPEG, PNG, WebP or AVIF (sniffed from the bytes, not the extension), at most 15 MB,
 * and decodable. Messages and order follow demo/admin/js/images.js.
 */
class AllowedImage implements ValidationRule
{
    public const TYPES_MESSAGE = 'Позволени са JPG, PNG, WebP и AVIF.';

    public const SIZE_MESSAGE = 'Файлът е по-голям от 15 MB.';

    public const UNREADABLE_MESSAGE = 'Изображението не може да бъде прочетено.';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $path = $value instanceof UploadedFile ? $value->getRealPath() : (is_string($value) ? $value : false);

        if ($path === false || ! is_file($path)) {
            $fail(self::UNREADABLE_MESSAGE);

            return;
        }

        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($path);
        if (! array_key_exists($mime, config('media.allowed'))) {
            $fail(self::TYPES_MESSAGE);

            return;
        }

        if (filesize($path) > config('media.max_bytes')) {
            $fail(self::SIZE_MESSAGE);

            return;
        }

        try {
            app(ImageStorage::class)->manager()->decodePath($path);
        } catch (Throwable) {
            $fail(self::UNREADABLE_MESSAGE);
        }
    }
}
