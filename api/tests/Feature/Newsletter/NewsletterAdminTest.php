<?php

namespace Tests\Feature\Newsletter;

use App\Filament\Resources\NewsletterSubscriberResource;
use App\Filament\Resources\NewsletterSubscriberResource\Pages\ListNewsletterSubscribers;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\NewsletterSubscriber;
use App\Services\Newsletter\NewsletterService;
use Filament\Actions\Testing\TestAction;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class NewsletterAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
    }

    public function test_list_shows_the_columns_with_status_labels_and_has_no_create(): void
    {
        $pending = NewsletterSubscriber::factory()->create(['email' => 'p@example.bg']);
        $confirmed = NewsletterSubscriber::factory()->confirmed()->create(['email' => 'c@example.bg']);
        NewsletterSubscriber::factory()->unsubscribed()->create(['email' => 'u@example.bg']);

        Livewire::test(ListNewsletterSubscribers::class)
            ->assertCanSeeTableRecords(NewsletterSubscriber::all())
            ->assertSee('Чака потвърждение')
            ->assertSee('Потвърден')
            ->assertSee('Отписан')
            ->assertSee('Абониран на')
            ->assertDontSee('Създай')
            ->searchTable('c@example')
            ->assertCanSeeTableRecords([$confirmed])
            ->assertCanNotSeeTableRecords([$pending]);

        $this->assertFalse(NewsletterSubscriberResource::canCreate());
    }

    public function test_the_status_filter_narrows_the_list(): void
    {
        $pending = NewsletterSubscriber::factory()->create();
        $confirmed = NewsletterSubscriber::factory()->confirmed()->create();

        Livewire::test(ListNewsletterSubscribers::class)
            ->filterTable('status', 'confirmed')
            ->assertCanSeeTableRecords([$confirmed])
            ->assertCanNotSeeTableRecords([$pending]);
    }

    public function test_deleting_a_subscriber_removes_the_row_and_writes_the_audit_entry(): void
    {
        $subscriber = NewsletterSubscriber::factory()->confirmed()->create(['email' => 'gone@example.bg']);

        Livewire::test(ListNewsletterSubscribers::class)
            ->callAction(TestAction::make('erase')->table($subscriber))
            ->assertNotified('Абонатът е изтрит.');

        $this->assertDatabaseMissing('newsletter_subscribers', ['email' => 'gone@example.bg']);
        $log = AuditLog::where('entity_type', 'newsletter_subscriber')->sole();
        $this->assertSame('delete', $log->action);
        $this->assertSame('Изтрит абонат: gone@example.bg', $log->summary);
    }

    public function test_the_csv_export_has_the_bom_semicolons_crlf_and_only_confirmed_addresses(): void
    {
        NewsletterSubscriber::factory()->confirmed()->create(['email' => 'one@example.bg', 'confirmed_at' => '2026-03-05 10:30:00']);
        NewsletterSubscriber::factory()->confirmed()->create(['email' => '+evil@example.bg', 'confirmed_at' => '2026-03-06 10:30:00']);
        NewsletterSubscriber::factory()->create(['email' => 'pending@example.bg']);
        NewsletterSubscriber::factory()->unsubscribed()->create(['email' => 'out@example.bg']);

        $out = fopen('php://memory', 'w+');
        app(NewsletterService::class)->writeConfirmedCsv($out);
        rewind($out);
        $csv = stream_get_contents($out);

        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        $this->assertSame(
            "\xEF\xBB\xBFИмейл;\"Потвърден на\"\r\none@example.bg;\"05.03.26, 12:30\"\r\n'+evil@example.bg;\"06.03.26, 12:30\"\r\n",
            $csv,
        );
        $this->assertStringNotContainsString('pending@', $csv);
        $this->assertMatchesRegularExpression('/^abonati-\d{4}-\d{2}-\d{2}\.csv$/', app(NewsletterService::class)->csvFileName());
    }

    public function test_the_export_action_downloads_the_file(): void
    {
        NewsletterSubscriber::factory()->confirmed()->create();

        Livewire::test(ListNewsletterSubscribers::class)
            ->callAction('export')
            ->assertFileDownloaded();
    }
}
