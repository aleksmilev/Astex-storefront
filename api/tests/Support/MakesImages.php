<?php

namespace Tests\Support;

use Illuminate\Http\UploadedFile;

/** Builds small real images with GD, so tests never depend on binary fixtures. */
trait MakesImages
{
    /** @return string Raw bytes. */
    protected function imageBytes(string $format = 'jpeg', int $w = 300, int $h = 200): string
    {
        $im = imagecreatetruecolor($w, $h);
        imagefilledrectangle($im, 0, 0, $w, $h, imagecolorallocate($im, 40, 90, 200));
        imagefilledrectangle($im, 0, 0, intdiv($w, 2), intdiv($h, 2), imagecolorallocate($im, 230, 60, 60));

        ob_start();
        match ($format) {
            'jpeg' => imagejpeg($im, null, 90),
            'png' => imagepng($im),
            'webp' => imagewebp($im, null, 80),
            'avif' => imageavif($im, null, 60),
        };

        return ob_get_clean();
    }

    /** A JPEG with an EXIF orientation tag (6 = rotate 90° clockwise to display). */
    protected function exifRotatedJpeg(int $w, int $h, int $orientation = 6): string
    {
        $jpeg = $this->imageBytes('jpeg', $w, $h);
        $tiff = "II*\x00\x08\x00\x00\x00"           // little endian, IFD at offset 8
            ."\x01\x00"                            // one entry
            ."\x12\x01\x03\x00\x01\x00\x00\x00".pack('v', $orientation)."\x00\x00" // Orientation, SHORT, 1 value
            ."\x00\x00\x00\x00";                   // no next IFD
        $payload = "Exif\x00\x00".$tiff;
        $app1 = "\xFF\xE1".pack('n', strlen($payload) + 2).$payload;

        return substr($jpeg, 0, 2).$app1.substr($jpeg, 2);
    }

    protected function uploaded(string $bytes, string $name = 'photo.jpg'): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'img');
        file_put_contents($path, $bytes);

        return new UploadedFile($path, $name, null, null, true);
    }
}
