<?php

namespace Tests\Feature\Editor;

use App\Models\ContentEntry;
use Database\Seeders\ContentAssetsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PruneOrphanContentImagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_old_unreferenced_files_are_deleted_and_the_rest_kept(): void
    {
        Storage::fake('public');
        $this->seed(ContentAssetsSeeder::class);
        $disk = Storage::disk('public');
        $old = now()->subDays(2)->getTimestamp();

        foreach (['content/orphan.jpg', 'content/orphan-thumb.webp', 'content/used.jpg', 'content/used-card.webp', 'content/fresh.jpg'] as $file) {
            $disk->put($file, 'x');
        }
        foreach (['content/orphan.jpg', 'content/orphan-thumb.webp', 'content/used.jpg', 'content/used-card.webp'] as $file) {
            touch($disk->path($file), $old);
        }
        ContentEntry::create(['key' => 'home.hero', 'value' => ['path' => 'content/used.jpg', 'alt' => 'a']]);
        $defaults = $disk->allFiles('content/defaults');
        $this->assertNotEmpty($defaults);

        $this->artisan('content:prune-images')->assertSuccessful();

        $disk->assertMissing('content/orphan.jpg');
        $disk->assertMissing('content/orphan-thumb.webp');
        $disk->assertExists('content/used.jpg');
        $disk->assertExists('content/used-card.webp');
        $disk->assertExists('content/fresh.jpg');
        $this->assertSame($defaults, $disk->allFiles('content/defaults'));
    }
}
