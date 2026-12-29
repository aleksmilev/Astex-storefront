<?php

namespace Tests\Feature\Content;

use App\Models\Admin;
use App\Services\Content\ContentRepository;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ContentEndpointTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Cache::flush();
    }

    public function test_returns_every_default(): void
    {
        $response = $this->getJson('/api/content')->assertOk();

        $response->assertHeader('Cache-Control', 'max-age=60, public');
        $texts = $response->json('texts');
        $this->assertSame('+359 2 000 00 00', $texts['shared.phone']);
        $this->assertSame('/info/kak-rabotim', $texts['shared.link1.href']);
        $this->assertSame("Техника за работа.\nИ за всеки ден.", $texts['home.hero.title']);
        $this->assertSame('000000000', $texts['shared.eik']);
        $this->assertSame('Цените и наличностите се потвърждават при обработката на всяка поръчка.', $texts['shared.note']);
        $this->assertSame('Понеделник – петък, 09:00–18:00', $texts['info.contact.support_hours']);
        $this->assertSame(['home.hero', 'home.info.0', 'home.info.1'], array_keys($response->json('images')));
        $this->assertArrayNotHasKey('path', $response->json('images')['home.hero']);
    }

    public function test_groups_filter_by_prefix(): void
    {
        $texts = $this->getJson('/api/content?groups=shared')->assertOk()->json('texts');

        $this->assertArrayHasKey('shared.phone', $texts);
        $this->assertArrayNotHasKey('home.hero.title', $texts);

        $both = $this->getJson('/api/content?groups=shared.brand,info')->json('texts');
        $this->assertSame(['shared.brand', 'shared.tagline', 'info.contact.support_email', 'info.contact.support_hours', 'info.contact.address_note'], array_keys($both));
    }

    public function test_images_are_an_object_even_when_empty(): void
    {
        $this->get('/api/content?groups=shared.brand')->assertOk()->assertSee('"images":{}', false);
    }

    public function test_saved_value_shows_up_after_the_cache_version_bump(): void
    {
        $this->getJson('/api/content')->assertOk();

        app(ContentRepository::class)->saveGroup('shared.footer', ['shared.phone' => '+359 2 111 11 11'], [], Admin::factory()->create());

        $this->assertSame('+359 2 111 11 11', $this->getJson('/api/content')->json('texts')['shared.phone']);
    }
}
