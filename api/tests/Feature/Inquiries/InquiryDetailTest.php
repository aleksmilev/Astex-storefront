<?php

namespace Tests\Feature\Inquiries;

use App\Enums\InquiryStatus;
use App\Enums\SiteType;
use App\Filament\Resources\InquiryResource\Pages\ViewInquiry;
use App\Filament\Support\StaleRecordException;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Inquiry;
use App\Models\InquiryEvent;
use App\Models\InquiryItem;
use App\Models\Product;
use App\Services\Inquiries\InquiryService;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class InquiryDetailTest extends TestCase
{
    use RefreshDatabase;

    private Admin $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = Admin::factory()->create(['name' => 'Мария Админ']);
        $this->actingAs($this->admin, 'admin');
        Filament::setCurrentPanel('admin');
        config(['app.frontend_url' => 'https://shop.test']);
    }

    private function page(Inquiry $inquiry)
    {
        return Livewire::test(ViewInquiry::class, ['record' => $inquiry->getKey()]);
    }

    public function test_the_customer_data_section_with_contact_links(): void
    {
        $inquiry = Inquiry::factory()->quote()->create([
            'number' => 'RQ-1234567', 'name' => 'Георги Петров', 'company' => 'Петров ООД', 'phone' => '+359 88 123 4567',
            'email' => 'g@example.bg', 'message' => "Първи ред\nВтори ред",
        ]);

        $html = $this->page($inquiry)
            ->assertSee('Оферта RQ-1234567')
            ->assertSee('Данни от клиента')
            ->assertSee('Георги Петров')
            ->assertSee('Петров ООД')
            ->assertSee('Първи ред')
            ->html();

        $this->assertStringContainsString('href="tel:+359881234567"', $html);
        $this->assertStringContainsString('aria-label="Обади се на +359 88 123 4567"', $html);
        $this->assertStringContainsString('href="mailto:g@example.bg"', $html);
        $this->assertStringContainsString('aria-label="Изпрати имейл до g@example.bg"', $html);
    }

    public function test_empty_optional_fields_show_a_dash(): void
    {
        $inquiry = Inquiry::factory()->website()->create(['company' => null, 'phone' => null]);

        $this->page($inquiry)->assertSee('—');
    }

    public function test_kind_specific_rows(): void
    {
        $this->page(Inquiry::factory()->website(SiteType::Shop)->create())
            ->assertSee('Вид сайт')->assertSee('Онлайн магазин');

        $this->page(Inquiry::factory()->contact()->create())
            ->assertSee('Тема')->assertSee('Продукти и оферти');
    }

    public function test_a_question_links_to_the_storefront_product_and_flags_an_archived_one(): void
    {
        $product = Product::factory()->create(['name' => 'Тестов лаптоп', 'slug' => 'testov-laptop-ax-2001', 'sku' => 'AX-2001']);
        $inquiry = Inquiry::factory()->question($product)->create();

        $html = $this->page($inquiry)->assertSee('Продукт')->assertDontSee('Този продукт е архивиран.')->html();
        $this->assertStringContainsString('href="https://shop.test/produkt/testov-laptop-ax-2001"', $html);
        $this->assertStringContainsString('target="_blank"', $html);

        $product->update(['is_archived' => true]);
        $this->page($inquiry->fresh())->assertSee('Този продукт е архивиран.');
    }

    public function test_the_quote_items_show_tier_values_pack_on_request_and_the_indicative_total(): void
    {
        $inquiry = Inquiry::factory()->quote()->create();
        InquiryItem::factory()->create(['inquiry_id' => $inquiry->id, 'name' => 'Лаптоп', 'config' => '32 GB', 'qty' => 5, 'unit_base_cents' => 100000, 'position' => 0]);
        InquiryItem::factory()->pack('Старт')->create(['inquiry_id' => $inquiry->id, 'qty' => 2, 'position' => 1]);

        // qty 5 → −3 %: round(100000 × 0.97) × 5 = 485 000 cents.
        $this->page($inquiry)
            ->assertSee('Заявени артикули')
            ->assertSee('Лаптоп (32 GB)')
            ->assertSee('5 бр.')
            ->assertSee('4 850,00 €')
            ->assertSee('Старт')
            ->assertSee('по оферта')
            ->assertSee('Ориентировъчна стойност без ДДС (с отстъпките за количество): 4 850,00 €');
    }

    public function test_the_items_section_is_only_for_quotes_with_items(): void
    {
        $this->page(Inquiry::factory()->quote()->create())->assertDontSee('Заявени артикули');
        $this->page(Inquiry::factory()->contact()->create())->assertDontSee('Заявени артикули');
    }

    public function test_the_processing_form_loads_the_current_values(): void
    {
        $inquiry = Inquiry::factory()->status(InquiryStatus::Answered)->create(['admin_note' => 'Звъннах му.']);

        $this->page($inquiry)
            ->assertSee('Обработка')
            ->assertSee('Вътрешна бележка')
            ->assertSee('Вижда се само от администратора.')
            ->assertSee('Запази промените')
            ->assertFormSet(['status' => 'answered', 'admin_note' => 'Звъннах му.']);
    }

    public function test_a_status_change_creates_an_event_an_audit_and_a_toast(): void
    {
        $inquiry = Inquiry::factory()->quote()->create(['number' => 'RQ-1234567']);

        $this->page($inquiry)
            ->set('data.status', 'processing')
            ->call('save')
            ->assertHasNoFormErrors()
            ->assertNotified('Запитването е обновено.')
            ->assertSee('Мария Админ · Нов → В обработка');

        $inquiry->refresh();
        $this->assertSame(InquiryStatus::Processing, $inquiry->status);

        $event = $inquiry->events()->first();
        $this->assertSame(['status', 'new', 'processing', $this->admin->id, 'Мария Админ'], [$event->type, $event->from, $event->to, $event->admin_id, $event->by_name]);

        $audit = AuditLog::query()->latest('id')->first();
        $this->assertSame('Запитване RQ-1234567: Нов → В обработка', $audit->summary);
        $this->assertSame(['status', 'inquiry', (string) $inquiry->id, 'Мария Админ'], [$audit->action, $audit->entity_type, $audit->entity_id, $audit->admin_name]);
        $this->assertEquals(['status' => ['from' => 'new', 'to' => 'processing']], $audit->changes);
    }

    public function test_a_note_only_change_creates_a_note_event_and_an_update_audit(): void
    {
        $inquiry = Inquiry::factory()->create(['number' => 'RQ-1234567']);

        $this->page($inquiry)
            ->set('data.admin_note', '  Позвънете във вторник.  ')
            ->call('save')
            ->assertNotified('Запитването е обновено.')
            ->assertSee('Бележката е променена');

        $inquiry->refresh();
        $this->assertSame('Позвънете във вторник.', $inquiry->admin_note);
        $this->assertSame(InquiryStatus::New, $inquiry->status);
        $this->assertSame(['note'], $inquiry->events->pluck('type')->all());

        $audit = AuditLog::query()->latest('id')->first();
        $this->assertSame('Обновено запитване RQ-1234567', $audit->summary);
        $this->assertSame('update', $audit->action);
    }

    public function test_both_fields_changed_gives_two_events_and_a_status_summary(): void
    {
        $inquiry = Inquiry::factory()->create(['number' => 'RQ-1234567']);

        $this->page($inquiry)->set('data.status', 'closed')->set('data.admin_note', 'Готово.')->call('save');

        $this->assertEqualsCanonicalizing(['status', 'note'], $inquiry->events()->pluck('type')->all());
        $this->assertSame(1, AuditLog::query()->count());
        $this->assertSame('Запитване RQ-1234567: Нов → Затворен', AuditLog::query()->first()->summary);
    }

    public function test_saving_without_changes_writes_nothing(): void
    {
        $inquiry = Inquiry::factory()->create(['admin_note' => 'Бележка']);
        $before = $inquiry->fresh()->updated_at->format('Y-m-d H:i:s.u');

        $this->page($inquiry)->call('save')->assertNotified('Запитването е обновено.');

        $this->assertSame(0, InquiryEvent::count());
        $this->assertSame(0, AuditLog::query()->where('entity_type', 'inquiry')->count());
        $this->assertSame($before, $inquiry->fresh()->updated_at->format('Y-m-d H:i:s.u'));
    }

    public function test_clearing_the_note_is_a_note_change(): void
    {
        $inquiry = Inquiry::factory()->create(['admin_note' => 'Стара']);

        $this->page($inquiry)->set('data.admin_note', '')->call('save');

        $this->assertNull($inquiry->fresh()->admin_note);
        $this->assertSame(['note'], $inquiry->events()->pluck('type')->all());
    }

    public function test_a_stale_form_is_refused_and_nothing_is_written(): void
    {
        $inquiry = Inquiry::factory()->create();

        $page = $this->page($inquiry);

        // Someone else saves in the meantime.
        $inquiry->update(['admin_note' => 'От другия таб']);

        $page->set('data.status', 'processing')->set('data.admin_note', 'Моята')
            ->call('save')
            ->assertNotified(StaleRecordException::MESSAGE);

        $inquiry->refresh();
        $this->assertSame(InquiryStatus::New, $inquiry->status);
        $this->assertSame('От другия таб', $inquiry->admin_note);
        $this->assertSame(0, InquiryEvent::count());
        $this->assertSame(0, AuditLog::query()->where('entity_type', 'inquiry')->count());
    }

    public function test_two_saves_from_the_same_page_work_because_the_token_is_refreshed(): void
    {
        $inquiry = Inquiry::factory()->create();

        $this->page($inquiry)
            ->set('data.status', 'processing')->call('save')
            ->set('data.status', 'answered')->call('save')
            ->assertNotified('Запитването е обновено.');

        $this->assertSame(InquiryStatus::Answered, $inquiry->fresh()->status);
        $this->assertSame(2, $inquiry->events()->count());
    }

    public function test_the_note_is_limited_to_2000_characters(): void
    {
        $inquiry = Inquiry::factory()->create();

        $this->page($inquiry)
            ->set('data.admin_note', str_repeat('а', 2001))
            ->call('save')
            ->assertHasErrors(['data.admin_note']);

        $this->assertNull($inquiry->fresh()->admin_note);
    }

    public function test_the_history_lists_events_newest_first_in_sofia_time(): void
    {
        $inquiry = Inquiry::factory()->create();
        InquiryEvent::factory()->create(['inquiry_id' => $inquiry->id, 'type' => 'status', 'from' => '', 'to' => 'new', 'by_name' => 'Система', 'created_at' => '2026-12-30 08:00:00']);
        InquiryEvent::factory()->create(['inquiry_id' => $inquiry->id, 'type' => 'status', 'from' => 'new', 'to' => 'processing', 'by_name' => 'Мария Админ', 'created_at' => '2026-12-30 09:30:00']);

        $text = $this->page($inquiry)->assertSee('История')->html();
        $text = preg_replace('/\s+/', ' ', strip_tags($text));

        $newer = strpos($text, '30.12.26, 11:30 · Мария Админ · Нов → В обработка');
        $older = strpos($text, '30.12.26, 10:00 · Система · → Нов');
        $this->assertNotFalse($newer);
        $this->assertNotFalse($older);
        $this->assertLessThan($older, $newer);
    }

    public function test_the_service_throws_on_a_stale_token(): void
    {
        $inquiry = Inquiry::factory()->create();

        $this->expectException(StaleRecordException::class);
        app(InquiryService::class)->process($inquiry, ['status' => 'closed'], $this->admin, '2000-01-01T00:00:00.000000Z');
    }
}
