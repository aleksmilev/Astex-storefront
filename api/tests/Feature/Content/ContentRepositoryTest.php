<?php

namespace Tests\Feature\Content;

use App\Jobs\GenerateContentImageVariants;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\ContentEntry;
use App\Services\Content\ContentCache;
use App\Services\Content\ContentRepository;
use Database\Seeders\ContentAssetsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class ContentRepositoryTest extends TestCase
{
    use RefreshDatabase;

    private Admin $admin;

    private ContentRepository $repo;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->seed(ContentAssetsSeeder::class);
        $this->admin = Admin::factory()->create();
        $this->repo = app(ContentRepository::class);
    }

    public function test_changed_value_is_stored_audited_and_bumps_the_version(): void
    {
        $before = app(ContentCache::class)->version();

        $changed = $this->repo->saveGroup('shared.footer', ['shared.phone' => '+359 2 111 11 11'], [], $this->admin);

        $this->assertTrue($changed);
        $this->assertSame('+359 2 111 11 11', ContentEntry::find('shared.phone')->value);
        $this->assertSame($this->admin->id, ContentEntry::find('shared.phone')->updated_by_admin_id);
        $this->assertSame($before + 1, app(ContentCache::class)->version());

        $log = AuditLog::sole();
        $this->assertSame('update', $log->action);
        $this->assertSame('content', $log->entity_type);
        $this->assertSame('shared.footer', $log->entity_id);
        $this->assertSame('Редактирана част от сайта: Контакти', $log->summary);
    }

    public function test_saving_the_default_value_deletes_the_row(): void
    {
        $this->repo->saveGroup('shared.footer', ['shared.company' => 'Друга фирма'], [], $this->admin);
        $this->assertNotNull(ContentEntry::find('shared.company'));

        $this->repo->saveGroup('shared.footer', ['shared.company' => 'Астекс Технолоджис ЕООД'], [], $this->admin);

        $this->assertNull(ContentEntry::find('shared.company'));
        $this->assertSame(2, AuditLog::count());
    }

    public function test_saving_without_changes_writes_nothing(): void
    {
        $before = app(ContentCache::class)->version();

        $changed = $this->repo->saveGroup('shared.footer', ['shared.phone' => '  +359 2 000 00 00 '], [], $this->admin);

        $this->assertFalse($changed);
        $this->assertSame(0, ContentEntry::count());
        $this->assertSame(0, AuditLog::count());
        $this->assertSame($before, app(ContentCache::class)->version());
    }

    public function test_invalid_values_are_rejected_with_demo_messages_and_nothing_is_written(): void
    {
        try {
            $this->repo->saveGroup('shared.topbar', [
                'shared.phone' => 'abc',
                'shared.hours' => '',
                'shared.link1.href' => 'javascript:x',
            ], [], $this->admin);
            $this->fail('Expected a validation error.');
        } catch (ValidationException $e) {
            $this->assertSame([
                'shared.phone' => ['Въведете валиден телефон за „Телефон“.'],
                'shared.hours' => ['Попълнете „Работно време“.'],
                'shared.link1.href' => ['Въведете валиден адрес за „Адрес“.'],
            ], $e->errors());
        }

        $this->assertSame(0, ContentEntry::count());
    }

    public function test_shared_phone_saved_through_the_footer_shows_in_the_top_bar(): void
    {
        $this->repo->saveGroup('shared.footer', ['shared.phone' => '+359 2 111 11 11'], [], $this->admin);

        $this->assertSame('+359 2 111 11 11', $this->repo->group('shared.topbar')['texts']['shared.phone']);
        $this->assertSame('+359 2 111 11 11', $this->repo->group('shared.footer')['texts']['shared.phone']);
    }

    public function test_long_values_keep_newlines(): void
    {
        $this->repo->saveGroup('home.hero', ['home.hero.title' => "Ред едно\r\nРед две"], [], $this->admin);

        $this->assertSame("Ред едно\nРед две", $this->repo->all()['texts']['home.hero.title']);
    }

    public function test_keys_outside_the_group_are_refused(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        $this->repo->saveGroup('shared.brand', ['shared.phone' => '+359 2 111 11 11'], [], $this->admin);
    }

    public function test_reset_of_footer_keeps_the_shared_phone_and_reset_of_topbar_clears_it(): void
    {
        $this->repo->saveGroup('shared.footer', ['shared.phone' => '+359 2 111 11 11', 'shared.company' => 'Друга'], [], $this->admin);

        $this->assertTrue($this->repo->resetGroup('shared.footer', $this->admin));
        $this->assertNull(ContentEntry::find('shared.company'));
        $this->assertNotNull(ContentEntry::find('shared.phone'));

        $this->assertTrue($this->repo->resetGroup('shared.topbar', $this->admin));
        $this->assertNull(ContentEntry::find('shared.phone'));

        $this->assertSame(
            'Върната по подразбиране част от сайта: Горна лента',
            AuditLog::latest('id')->first()->summary,
        );
    }

    public function test_reset_with_nothing_to_reset_is_silent(): void
    {
        $this->assertFalse($this->repo->resetGroup('home.hero', $this->admin));
        $this->assertSame(0, AuditLog::count());
    }

    public function test_image_slot_defaults_and_override(): void
    {
        $default = $this->repo->all()['images']['home.hero'];
        $this->assertSame('/storage/content/defaults/hero.webp', $default['url']);
        $this->assertSame('Модерно работно пространство с лаптоп и монитор', $default['alt']);

        Bus::fake();
        Storage::disk('public')->putFileAs('content', UploadedFile::fake()->image('b.jpg', 40, 30), 'banner.jpg');

        $this->assertTrue($this->repo->saveGroup('home.hero', [], ['home.hero' => ['path' => 'content/banner.jpg', 'alt' => 'Нов банер']], $this->admin));

        $image = $this->repo->all()['images']['home.hero'];
        $this->assertSame('/storage/content/banner.jpg', $image['url']);
        $this->assertSame('Нов банер', $image['alt']);
        $this->assertEquals(['path' => 'content/banner.jpg', 'alt' => 'Нов банер'], ContentEntry::find('home.hero')->value);
        Bus::assertDispatched(GenerateContentImageVariants::class, fn ($j) => $j->path === 'content/banner.jpg');
    }

    public function test_alt_only_change_does_not_dispatch_a_variant_job(): void
    {
        Bus::fake();

        $this->repo->saveGroup('home.hero', [], ['home.hero' => ['path' => 'content/defaults/hero.webp', 'alt' => 'Друг текст']], $this->admin);

        Bus::assertNotDispatched(GenerateContentImageVariants::class);
        $this->assertSame('Друг текст', $this->repo->all()['images']['home.hero']['alt']);
    }

    public function test_image_back_to_default_deletes_the_row(): void
    {
        $this->repo->saveGroup('home.hero', [], ['home.hero' => ['path' => 'content/defaults/hero.webp', 'alt' => 'Друг']], $this->admin);
        $this->repo->saveGroup('home.hero', [], ['home.hero' => ['path' => 'content/defaults/hero.webp', 'alt' => 'Модерно работно пространство с лаптоп и монитор']], $this->admin);

        $this->assertNull(ContentEntry::find('home.hero'));
    }

    public function test_missing_image_file_and_long_alt_are_rejected(): void
    {
        try {
            $this->repo->saveGroup('home.hero', [], ['home.hero' => ['path' => 'content/nope.jpg', 'alt' => '']], $this->admin);
            $this->fail();
        } catch (ValidationException $e) {
            $this->assertSame(['home.hero' => ['Качете изображение за „Снимка на банера“.']], $e->errors());
        }

        try {
            $this->repo->saveGroup('home.hero', [], ['home.hero' => ['path' => 'content/defaults/hero.webp', 'alt' => str_repeat('а', 251)]], $this->admin);
            $this->fail();
        } catch (ValidationException $e) {
            $this->assertSame(['home.hero' => ['„Алтернативен текст“ е твърде дълго.']], $e->errors());
        }
    }

    public function test_variant_job_creates_webp_files_and_bumps_the_version(): void
    {
        Storage::disk('public')->putFileAs('content', UploadedFile::fake()->image('b.jpg', 400, 300), 'banner.jpg');
        $before = app(ContentCache::class)->version();

        GenerateContentImageVariants::dispatchSync('content/banner.jpg');

        Storage::disk('public')->assertExists(['content/banner-thumb.webp', 'content/banner-card.webp', 'content/banner-full.webp']);
        $this->assertSame($before + 1, app(ContentCache::class)->version());

        $this->repo->saveGroup('home.hero', [], ['home.hero' => ['path' => 'content/banner.jpg', 'alt' => '']], $this->admin);
        $image = $this->repo->all()['images']['home.hero'];
        $this->assertSame('/storage/content/banner-thumb.webp', $image['thumb']);
        $this->assertSame('/storage/content/banner-full.webp', $image['full']);
    }
}
