<?php

namespace Tests\Feature\Content;

use App\Models\InfoPage;
use App\Services\Content\LegalDrafts;
use Database\Seeders\InfoPagesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LegalDraftsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Cache::flush();
        $this->seed(InfoPagesSeeder::class);
    }

    /** Puts a page back to the first drafts (what a database seeded before this segment holds). */
    private function useFirstDrafts(string $key): void
    {
        $old = json_decode(file_get_contents(base_path('tests/Fixtures/legal-drafts-v1.json')), true)[$key];
        InfoPage::where('key', $key)->update([
            'title' => $old['title'],
            'lead' => $old['lead'],
            'sections' => json_encode($old['sections'], JSON_UNESCAPED_UNICODE),
            'seed_hash' => null,
        ]);
    }

    public function test_seeded_pages_carry_the_new_drafts_and_their_hash(): void
    {
        foreach (LegalDrafts::KEYS as $key) {
            $page = InfoPage::where('key', $key)->firstOrFail();
            $this->assertTrue($page->needs_legal_review);
            $this->assertSame(LegalDrafts::hash($page->title, $page->lead, $page->sections), $page->seed_hash);
        }
        $terms = InfoPage::where('key', 'terms')->firstOrFail();
        $text = json_encode($terms->sections, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $this->assertStringContainsString('5,90 € без ДДС', $text);
        $this->assertStringContainsString('14 дни', $text);
        $this->assertStringContainsString('ec.europa.eu/consumers/odr', $text);
    }

    public function test_untouched_first_drafts_are_updated_and_the_command_is_idempotent(): void
    {
        foreach (LegalDrafts::KEYS as $key) {
            $this->useFirstDrafts($key);
        }

        $this->artisan('content:update-legal-drafts')->assertSuccessful();

        foreach (LegalDrafts::KEYS as $key) {
            $page = InfoPage::where('key', $key)->firstOrFail();
            $this->assertSame(LegalDrafts::hash($page->title, $page->lead, $page->sections), $page->seed_hash);
        }
        $this->assertStringContainsString('SuperHosting', json_encode(InfoPage::where('key', 'privacy')->firstOrFail()->sections, JSON_UNESCAPED_UNICODE));

        $before = InfoPage::where('key', 'terms')->firstOrFail()->updated_at;
        $this->artisan('content:update-legal-drafts')->expectsOutputToContain('already current')->assertSuccessful();
        $this->assertEquals($before, InfoPage::where('key', 'terms')->firstOrFail()->updated_at);
    }

    public function test_an_edited_page_is_skipped_unless_forced(): void
    {
        $this->useFirstDrafts('terms');
        InfoPage::where('key', 'terms')->update(['lead' => 'Моят текст от админа.']);

        $this->artisan('content:update-legal-drafts')->expectsOutputToContain('skipped')->assertSuccessful();
        $this->assertSame('Моят текст от админа.', InfoPage::where('key', 'terms')->firstOrFail()->lead);

        $this->artisan('content:update-legal-drafts --force')->assertSuccessful();
        $this->assertNotSame('Моят текст от админа.', InfoPage::where('key', 'terms')->firstOrFail()->lead);
    }

    public function test_a_page_edited_after_seeding_is_kept(): void
    {
        $page = InfoPage::where('key', 'privacy')->firstOrFail();
        $page->update(['lead' => 'Редактиран водещ текст.']);

        $this->artisan('content:update-legal-drafts')->assertSuccessful();

        $this->assertSame('Редактиран водещ текст.', $page->fresh()->lead);
    }

    public function test_the_public_page_exposes_the_review_flag(): void
    {
        $this->getJson('/api/info-pages/obshti-uslovia')->assertOk()->assertJsonPath('needs_legal_review', true);

        InfoPage::where('key', 'terms')->update(['needs_legal_review' => false]);
        Cache::flush();
        $this->getJson('/api/info-pages/obshti-uslovia')->assertOk()->assertJsonPath('needs_legal_review', false);
    }
}
