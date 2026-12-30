<?php

namespace Tests\Feature\Inquiries;

use App\Enums\InquiryKind;
use App\Enums\InquiryStatus;
use App\Filament\Resources\InquiryResource;
use App\Filament\Resources\InquiryResource\Pages\ListInquiries;
use App\Filament\Resources\InquiryResource\Pages\ViewInquiry;
use App\Filament\Support\NavBadge;
use App\Models\Admin;
use App\Models\Inquiry;
use App\Models\InquiryItem;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class InquiryListTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
    }

    public function test_the_default_filter_shows_only_new_inquiries(): void
    {
        $new = Inquiry::factory()->create();
        $processing = Inquiry::factory()->status(InquiryStatus::Processing)->create();
        $closed = Inquiry::factory()->status(InquiryStatus::Closed)->create();

        Livewire::test(ListInquiries::class)
            ->assertCanSeeTableRecords([$new])
            ->assertCanNotSeeTableRecords([$processing, $closed]);
    }

    public function test_the_status_filter_options_include_all(): void
    {
        $new = Inquiry::factory()->create();
        $processing = Inquiry::factory()->status(InquiryStatus::Processing)->create();
        $answered = Inquiry::factory()->status(InquiryStatus::Answered)->create();

        Livewire::test(ListInquiries::class)
            ->filterTable('status', 'all')
            ->assertCanSeeTableRecords([$new, $processing, $answered])
            ->filterTable('status', 'processing')
            ->assertCanSeeTableRecords([$processing])
            ->assertCanNotSeeTableRecords([$new, $answered]);
    }

    public function test_the_kind_filter(): void
    {
        $quote = Inquiry::factory()->quote()->create();
        $website = Inquiry::factory()->website()->create();
        $contact = Inquiry::factory()->contact()->create();

        Livewire::test(ListInquiries::class)
            ->filterTable('kind', InquiryKind::Website->value)
            ->assertCanSeeTableRecords([$website])
            ->assertCanNotSeeTableRecords([$quote, $contact]);
    }

    public function test_the_date_filter_uses_sofia_calendar_days_inclusive(): void
    {
        // 23:30 UTC on 30 Dec is 01:30 on 31 Dec in Sofia (UTC+2).
        $late = Inquiry::factory()->create(['created_at' => '2026-12-30 23:30:00']);
        $earlier = Inquiry::factory()->create(['created_at' => '2026-12-30 21:59:59']);
        $later = Inquiry::factory()->create(['created_at' => '2026-12-31 22:00:00']);

        Livewire::test(ListInquiries::class)
            ->filterTable('period', ['from' => '2026-12-31', 'until' => '2026-12-31'])
            ->assertCanSeeTableRecords([$late])
            ->assertCanNotSeeTableRecords([$earlier, $later])
            ->filterTable('period', ['from' => null, 'until' => '2026-12-30'])
            ->assertCanSeeTableRecords([$earlier])
            ->assertCanNotSeeTableRecords([$late, $later])
            ->filterTable('period', ['from' => '2026-12-31', 'until' => null])
            ->assertCanSeeTableRecords([$late, $later])
            ->assertCanNotSeeTableRecords([$earlier]);
    }

    public function test_search_ignores_case_and_whitespace_and_finds_phones_numbers_and_text(): void
    {
        $maria = Inquiry::factory()->create(['name' => 'Мария Иванова', 'company' => 'Нова Логистика', 'email' => 'maria@example.bg', 'phone' => '+359 88 123 4567', 'number' => 'RQ-1234567', 'message' => 'Търся Лаптопи за екипа']);
        $other = Inquiry::factory()->create(['name' => 'Петър', 'phone' => '+359 2 999 000', 'message' => 'друго']);

        $search = fn (string $term) => Livewire::test(ListInquiries::class)->filterTable('status', 'all')->searchTable($term);

        foreach (['+359 88 123', '+35988123', 'МАРИЯ', 'иванова', 'нова логистика', 'MARIA@EXAMPLE', 'лаптопи ЗА', '#RQ-1234567', 'rq-1234567', '  rq-123456  '] as $term) {
            $search($term)->assertCanSeeTableRecords([$maria])->assertCanNotSeeTableRecords([$other]);
        }
    }

    public function test_search_treats_like_wildcards_literally(): void
    {
        $plain = Inquiry::factory()->create(['message' => 'abc']);

        Livewire::test(ListInquiries::class)->searchTable('%')->assertCanNotSeeTableRecords([$plain]);
    }

    public function test_the_empty_state_texts_show_when_nothing_matches(): void
    {
        Inquiry::factory()->create();

        Livewire::test(ListInquiries::class)
            ->searchTable('няма такова нещо')
            ->assertSee('Няма запитвания по избраните филтри.')
            ->assertSee('Променете филтрите или обновете списъка.');
    }

    public function test_the_message_column_shows_the_excerpt_or_the_item_count(): void
    {
        $long = Inquiry::factory()->contact()->create(['message' => str_repeat('а', 100)]);
        $two = Inquiry::factory()->quote()->create(['message' => null]);
        InquiryItem::factory()->count(2)->create(['inquiry_id' => $two->id]);
        $one = Inquiry::factory()->quote()->create(['message' => null]);
        InquiryItem::factory()->create(['inquiry_id' => $one->id]);
        $none = Inquiry::factory()->quote()->create(['message' => null]);

        $this->assertSame(str_repeat('а', 80), InquiryResource::excerpt($long));
        $this->assertSame('2 артикула', InquiryResource::excerpt($two->loadCount('items')));
        $this->assertSame('1 артикул', InquiryResource::excerpt($one->loadCount('items')));
        $this->assertSame('—', InquiryResource::excerpt($none->loadCount('items')));

        Livewire::test(ListInquiries::class)
            ->assertSee(str_repeat('а', 80))
            ->assertDontSee(str_repeat('а', 81))
            ->assertSee('2 артикула');
    }

    public function test_the_columns_show_number_kind_client_and_status(): void
    {
        $inquiry = Inquiry::factory()->quote()->create([
            'number' => 'RQ-7654321', 'name' => 'Георги Петров', 'company' => 'Петров ООД', 'phone' => '+359 88 000 0000', 'email' => 'g@example.bg',
            'created_at' => '2026-12-30 21:05:00',
        ]);

        Livewire::test(ListInquiries::class)
            ->assertSee('RQ-7654321')
            ->assertSee('Георги Петров')
            ->assertSee('Петров ООД · +359 88 000 0000 · g@example.bg')
            ->assertSee('Оферта')
            ->assertSee('Нов')
            ->assertSee('30.12.26, 23:05')
            ->assertTableColumnExists('status')
            ->assertCanSeeTableRecords([$inquiry]);
    }

    public function test_the_search_placeholder_the_reset_label_and_refresh_action(): void
    {
        Livewire::test(ListInquiries::class)
            ->assertSee('Име, фирма, имейл, телефон, съобщение…', false)
            ->assertSee('Изчисти')
            ->assertSee('Обнови');
    }

    public function test_clearing_filters_returns_to_the_new_default(): void
    {
        $new = Inquiry::factory()->create();
        $closed = Inquiry::factory()->status(InquiryStatus::Closed)->create();

        Livewire::test(ListInquiries::class)
            ->filterTable('status', 'closed')
            ->assertCanSeeTableRecords([$closed])
            ->resetTableFilters()
            ->assertCanSeeTableRecords([$new])
            ->assertCanNotSeeTableRecords([$closed]);
    }

    public function test_the_list_is_paginated_by_20(): void
    {
        Inquiry::factory()->count(23)->create();

        $table = Livewire::test(ListInquiries::class)->assertCountTableRecords(23)->instance();

        $this->assertCount(20, $table->getTableRecords());
        $this->assertSame(20, $table->getTableRecordsPerPage());
        $this->assertSame([20], $table->getTable()->getPaginationPageOptions());
    }

    public function test_the_navigation_badge_counts_new_inquiries_and_hides_at_zero(): void
    {
        $this->assertNull(InquiryResource::getNavigationBadge());

        $first = Inquiry::factory()->create();
        Inquiry::factory()->create();
        Inquiry::factory()->status(InquiryStatus::Closed)->create();

        $this->assertSame('2', InquiryResource::getNavigationBadge());
        $this->assertSame('2 нови', (string) InquiryResource::getNavigationBadgeTooltip());

        $first->update(['status' => InquiryStatus::Processing]);
        $this->assertSame('1', InquiryResource::getNavigationBadge());

        Inquiry::query()->delete();
        NavBadge::forget('requests.new');
        $this->assertNull(InquiryResource::getNavigationBadge());
    }

    public function test_there_is_no_create_edit_or_delete(): void
    {
        $inquiry = Inquiry::factory()->create();

        $this->assertFalse(InquiryResource::canCreate());
        $this->assertFalse(InquiryResource::canEdit($inquiry));
        $this->assertFalse(InquiryResource::canDelete($inquiry));
        $this->assertFalse(InquiryResource::canDeleteAny());
        $this->assertSame(['index', 'view'], array_keys(InquiryResource::getPages()));

        Livewire::test(ListInquiries::class)
            ->assertDontSee('Създай')
            ->assertDontSee('Изтрий')
            ->assertTableActionDoesNotExist('delete')
            ->assertTableActionDoesNotExist('edit')
            ->assertTableActionExists('view');
    }

    public function test_the_open_action_leads_to_the_detail_page(): void
    {
        $inquiry = Inquiry::factory()->quote()->create(['number' => 'RQ-1234567']);

        $this->get(InquiryResource::getUrl('index'))->assertOk()->assertSee('Запитвания');
        $this->get(InquiryResource::getUrl('view', ['record' => $inquiry]))
            ->assertOk()
            ->assertSee('Оферта RQ-1234567');

        Livewire::test(ViewInquiry::class, ['record' => $inquiry->getKey()])
            ->assertSee('Получено на');
    }

    public function test_the_dashboard_links_to_the_list(): void
    {
        $this->get(Filament::getPanel('admin')->getUrl())->assertOk()->assertSee(InquiryResource::getUrl('index'), false);
    }
}
