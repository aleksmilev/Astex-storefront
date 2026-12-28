<?php

namespace Tests\Feature\Media;

use App\Jobs\GenerateImageVariants;
use App\Models\Category;
use App\Models\Pack;
use App\Models\Product;
use App\Models\ProductImage;
use App\Rules\AllowedImage;
use App\Services\Catalog\CatalogCacheVersion;
use App\Services\Media\ImageStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Tests\Support\MakesImages;
use Tests\TestCase;

class ImagePipelineTest extends TestCase
{
    use MakesImages;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
    }

    private function errors(mixed $file): array
    {
        return Validator::make(['f' => $file], ['f' => [new AllowedImage]])->errors()->get('f');
    }

    private function dims(string $path): array
    {
        [$w, $h] = getimagesizefromstring(Storage::disk('public')->get($path));

        return [$w, $h];
    }

    private function image(int $w = 300, int $h = 200, ?Product $product = null): ProductImage
    {
        $product ??= Product::factory()->create();
        $stored = app(ImageStorage::class)->store($this->uploaded($this->imageBytes('jpeg', $w, $h)), "products/{$product->id}");

        return ProductImage::create(['product_id' => $product->id, 'path' => $stored->path, 'position' => 0, 'width' => $w, 'height' => $h]);
    }

    private function generate(ProductImage $image): void
    {
        (new GenerateImageVariants(ProductImage::class, $image->id))->handle(app(ImageStorage::class));
    }

    public function test_rule_accepts_jpeg_png_webp_and_avif(): void
    {
        foreach (['jpeg' => 'a.jpg', 'png' => 'a.png', 'webp' => 'a.webp', 'avif' => 'a.avif'] as $format => $name) {
            $this->assertSame([], $this->errors($this->uploaded($this->imageBytes($format), $name)), $format);
        }
    }

    public function test_rule_sniffs_the_content_not_the_extension(): void
    {
        $this->assertSame([AllowedImage::TYPES_MESSAGE], $this->errors($this->uploaded('just some text', 'photo.jpg')));
        $this->assertSame([AllowedImage::TYPES_MESSAGE], $this->errors($this->uploaded("<svg xmlns='http://www.w3.org/2000/svg'/>", 'x.png')));
        // A real image with a wrong extension is fine.
        $this->assertSame([], $this->errors($this->uploaded($this->imageBytes('png'), 'photo.txt')));
    }

    public function test_rule_rejects_files_over_15_mb(): void
    {
        $big = $this->imageBytes('jpeg').str_repeat("\0", 15 * 1024 * 1024 + 1);

        $this->assertSame([AllowedImage::SIZE_MESSAGE], $this->errors($this->uploaded($big)));
        $this->assertSame('Файлът е по-голям от 15 MB.', AllowedImage::SIZE_MESSAGE);
    }

    public function test_rule_rejects_undecodable_images(): void
    {
        // A real PNG cut in half still sniffs as PNG but cannot be decoded.
        $png = $this->imageBytes('png', 200, 200);
        $broken = substr($png, 0, intdiv(strlen($png), 2));

        $this->assertSame([AllowedImage::UNREADABLE_MESSAGE], $this->errors($this->uploaded($broken, 'x.png')));
        $this->assertSame([AllowedImage::UNREADABLE_MESSAGE], $this->errors('/no/such/file.png'));
    }

    public function test_store_writes_a_content_hashed_original_and_dedupes(): void
    {
        $storage = app(ImageStorage::class);
        $bytes = $this->imageBytes('jpeg', 300, 200);

        $a = $storage->store($this->uploaded($bytes, 'one.jpg'), 'products/7');
        $b = $storage->store($this->uploaded($bytes, 'two.png'), 'products/7/');

        $this->assertSame($a->path, $b->path);
        $this->assertMatchesRegularExpression('#^products/7/[0-9a-f]{12}\.jpg$#', $a->path);
        $this->assertSame(substr(sha1($bytes), 0, 12), $a->hash);
        $this->assertSame([300, 200], [$a->width, $a->height]);
        $this->assertCount(1, Storage::disk('public')->allFiles('products/7'));

        $png = $storage->store($this->uploaded($this->imageBytes('png'), 'x.dat'), 'packs/1');
        $this->assertStringEndsWith('.png', $png->path);
    }

    public function test_store_accepts_a_path_and_rejects_unsupported_files(): void
    {
        $storage = app(ImageStorage::class);
        $file = $this->uploaded($this->imageBytes('webp'));

        $this->assertStringEndsWith('.webp', $storage->store($file->getRealPath(), 'x')->path);

        $this->expectException(\RuntimeException::class);
        $storage->store($this->uploaded('nope'), 'x');
    }

    public function test_variants_for_names_the_expected_files(): void
    {
        $this->assertSame([
            'thumb' => 'products/7/abc123-thumb.webp',
            'card' => 'products/7/abc123-card.webp',
            'full' => 'products/7/abc123-full.webp',
        ], app(ImageStorage::class)->variantsFor('products/7/abc123.jpg'));
    }

    public function test_the_job_creates_three_webp_variants_within_their_limits(): void
    {
        $image = $this->image(3000, 1500);

        $this->generate($image);

        $image = $image->fresh();
        $this->assertEqualsCanonicalizing(['thumb', 'card', 'full'], array_keys($image->variants));
        foreach (['thumb' => 160, 'card' => 480, 'full' => 1200] as $name => $max) {
            $path = $image->variants[$name];
            $this->assertStringEndsWith("-$name.webp", $path);
            $this->assertSame('image/webp', getimagesizefromstring(Storage::disk('public')->get($path))['mime']);
            $this->assertSame([$max, $max / 2], $this->dims($path), $name);
        }
    }

    public function test_the_job_never_upscales(): void
    {
        $image = $this->image(300, 150);

        $this->generate($image);

        $variants = $image->fresh()->variants;
        $this->assertSame([300, 150], $this->dims($variants['full']));
        $this->assertSame([300, 150], $this->dims($variants['card']));
        $this->assertSame([160, 80], $this->dims($variants['thumb']));
    }

    public function test_the_job_applies_exif_orientation(): void
    {
        $product = Product::factory()->create();
        $stored = app(ImageStorage::class)->store($this->uploaded($this->exifRotatedJpeg(300, 100)), "products/{$product->id}");
        $image = ProductImage::create(['product_id' => $product->id, 'path' => $stored->path, 'position' => 0]);

        $this->generate($image);

        // Orientation 6 turns a 300x100 landscape photo into a 100x300 portrait.
        $this->assertSame([100, 300], [$stored->width, $stored->height]);
        $this->assertSame([100, 300], $this->dims($image->fresh()->variants['full']));
    }

    public function test_the_job_is_idempotent_and_repairs_missing_files(): void
    {
        $image = $this->image(600, 400);
        $this->generate($image);
        $variants = $image->fresh()->variants;
        $card = Storage::disk('public')->get($variants['card']);

        $this->generate($image);
        $this->assertSame($card, Storage::disk('public')->get($variants['card']));

        Storage::disk('public')->delete($variants['thumb']);
        $this->generate($image);
        $this->assertTrue(Storage::disk('public')->exists($variants['thumb']));
        $this->assertSame($variants, $image->fresh()->variants);
    }

    public function test_the_job_ignores_missing_models_and_files_and_bumps_the_cache_once_done(): void
    {
        (new GenerateImageVariants(ProductImage::class, 999999))->handle(app(ImageStorage::class));

        $product = Product::factory()->create();
        $ghost = ProductImage::create(['product_id' => $product->id, 'path' => 'products/x/missing.jpg', 'position' => 0]);
        $this->generate($ghost);
        $this->assertNull($ghost->fresh()->variants);

        $image = $this->image();
        Cache::flush();
        $before = app(CatalogCacheVersion::class)->current();
        $this->generate($image);
        $this->assertSame($before + 1, app(CatalogCacheVersion::class)->current());
        $this->generate($image);
        $this->assertSame($before + 1, app(CatalogCacheVersion::class)->current());
    }

    public function test_the_job_works_for_category_and_pack_columns(): void
    {
        $storage = app(ImageStorage::class);
        $pack = Pack::factory()->create(['image_path' => $storage->store($this->uploaded($this->imageBytes()), 'packs/1')->path]);
        $category = Category::factory()->create(['image_path' => $storage->store($this->uploaded($this->imageBytes('png')), 'categories/1')->path]);

        (new GenerateImageVariants(Pack::class, $pack->id, 'image_path', 'image_variants'))->handle($storage);
        (new GenerateImageVariants(Category::class, $category->id, 'image_path', 'image_variants'))->handle($storage);

        $this->assertCount(3, $pack->fresh()->image_variants);
        $this->assertCount(3, $category->fresh()->image_variants);
        $this->assertStringEndsWith('-card.webp', $pack->fresh()->imageUrl('card'));
        $this->assertStringEndsWith('-card.webp', $category->fresh()->imageUrl('card'));
    }

    public function test_replacing_an_image_deletes_the_old_files(): void
    {
        $image = $this->image();
        $this->generate($image);
        $image = $image->fresh();
        $old = [$image->path, ...array_values($image->variants)];
        $new = app(ImageStorage::class)->store($this->uploaded($this->imageBytes('png')), 'products/'.$image->product_id);

        $image->update(['path' => $new->path]);

        foreach ($old as $file) {
            Storage::disk('public')->assertMissing($file);
        }
        Storage::disk('public')->assertExists($new->path);
        $this->assertNull($image->fresh()->variants, 'variants of the old file are reset');
    }

    public function test_replacing_keeps_files_that_another_row_still_uses(): void
    {
        $product = Product::factory()->create();
        $a = $this->image(300, 200, $product);
        $this->generate($a);
        $a = $a->fresh();
        // A second row (same product, same dedupe path) shares the original.
        $b = ProductImage::create(['product_id' => $product->id, 'path' => $a->path, 'position' => 1]);
        $new = app(ImageStorage::class)->store($this->uploaded($this->imageBytes('png')), 'products/'.$product->id);

        $a->update(['path' => $new->path]);

        Storage::disk('public')->assertExists($b->path);

        $b->delete();
        Storage::disk('public')->assertMissing($b->path);
    }

    public function test_deleting_rows_removes_their_files(): void
    {
        $image = $this->image();
        $this->generate($image);
        $files = [$image->path, ...array_values($image->fresh()->variants)];

        $image->delete();

        foreach ($files as $file) {
            Storage::disk('public')->assertMissing($file);
        }

        $pack = Pack::factory()->create(['image_path' => app(ImageStorage::class)->store($this->uploaded($this->imageBytes()), 'packs/9')->path]);
        $path = $pack->image_path;
        $pack->update(['image_path' => null]);
        Storage::disk('public')->assertMissing($path);
    }

    public function test_changing_only_the_alt_text_keeps_files_and_variants(): void
    {
        $image = $this->image();
        $this->generate($image);
        $image = $image->fresh();

        $image->update(['alt' => 'Нов текст']);

        Storage::disk('public')->assertExists($image->path);
        $this->assertCount(3, $image->fresh()->variants);
    }

    public function test_delete_ignores_missing_files_and_url_is_root_relative(): void
    {
        $storage = app(ImageStorage::class);
        $storage->delete('nothing/here.jpg', ['thumb' => 'nothing/here-thumb.webp']);
        $storage->delete(null);

        $this->assertNull($storage->url(null));
        $this->assertStringEndsWith('/storage/products/1/a.jpg', $storage->url('products/1/a.jpg'));
    }
}
