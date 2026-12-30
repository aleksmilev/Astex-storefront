<?php

namespace Tests\Feature\Orders;

use App\Enums\OrderStatus;
use App\Filament\Resources\OrderResource\Pages\EditOrder;
use App\Filament\Resources\OrderResource\Pages\ListOrders;
use App\Models\Admin;
use App\Models\Customer;
use App\Models\Order;
use App\Services\Orders\OrdersCsvExporter;
use App\Support\Money;
use App\Support\SofiaDate;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class OrderExportAndPrintTest extends TestCase
{
    use RefreshDatabase;

    private function csv(iterable $orders): string
    {
        $handle = fopen('php://memory', 'w+');
        app(OrdersCsvExporter::class)->write($handle, $orders);
        rewind($handle);

        return (string) stream_get_contents($handle);
    }

    public function test_the_exporter_writes_bom_semicolons_crlf_quotes_and_the_columns_in_order(): void
    {
        $order = Order::factory()->withItems([['qty' => 2, 'unit_base_cents' => 52400]])->status(OrderStatus::Shipped)->withCompany('Алфа "Бета" ЕООД')->create([
            'number' => 'AX-1234567',
            'customer_name' => 'Иван Петров',
            'email' => 'ivan@example.bg',
            'phone' => '+359 88 123 4567',
            'created_at' => '2026-12-30 15:05:00',
        ]);
        $order = Order::withSum('items as items_qty_sum', 'qty')->findOrFail($order->id);

        $csv = $this->csv([$order]);

        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        $lines = explode("\r\n", substr($csv, 3));
        $this->assertSame('"Номер";"Дата";"Клиент";"Фирма";"Имейл";"Телефон";"Артикули";"Общо с ДДС";"Статус"', $lines[0]);
        $this->assertSame('', $lines[2]);
        $this->assertSame(
            '"AX-1234567";"30.12.26, 17:05";"Иван Петров";"Алфа ""Бета"" ЕООД";"ivan@example.bg";"+359 88 123 4567";"2";"'.OrdersCsvExporter::amount($order->total_cents).'";"Изпратена"',
            $lines[1],
        );
    }

    public function test_amounts_use_a_comma_decimal_without_grouping(): void
    {
        $this->assertSame('1258,80', OrdersCsvExporter::amount(125880));
        $this->assertSame('0,05', OrdersCsvExporter::amount(5));
        $this->assertSame('12,00', OrdersCsvExporter::amount(1200));
    }

    public function test_cells_that_look_like_spreadsheet_formulas_are_neutralised(): void
    {
        $order = Order::factory()->create(['customer_name' => '=HYPERLINK("http://x")']);

        $this->assertStringContainsString('"\'=HYPERLINK(""http://x"")"', $this->csv([$order]));
    }

    public function test_the_file_name_uses_the_sofia_date(): void
    {
        $this->assertSame('porachki-'.SofiaDate::today().'.csv', app(OrdersCsvExporter::class)->fileName());
    }

    public function test_the_export_action_respects_the_status_filter_and_search(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
        Order::factory()->create(['number' => 'AX-1111111', 'customer_name' => 'Нова Поръчка']);
        Order::factory()->status(OrderStatus::Shipped)->create(['number' => 'AX-2222222', 'customer_name' => 'Изпратена Поръчка']);

        $default = Livewire::test(ListOrders::class)->callAction('export');
        $default->assertFileDownloaded('porachki-'.SofiaDate::today().'.csv');

        $content = $this->downloaded(Livewire::test(ListOrders::class));
        $this->assertStringContainsString('AX-1111111', $content);
        $this->assertStringNotContainsString('AX-2222222', $content);

        $all = Livewire::test(ListOrders::class)->filterTable('status', 'all');
        $content = $this->downloaded($all);
        $this->assertStringContainsString('AX-1111111', $content);
        $this->assertStringContainsString('AX-2222222', $content);

        $searched = Livewire::test(ListOrders::class)->filterTable('status', 'all')->searchTable('Изпратена');
        $content = $this->downloaded($searched);
        $this->assertStringContainsString('AX-2222222', $content);
        $this->assertStringNotContainsString('AX-1111111', $content);
    }

    private function downloaded($component): string
    {
        $component->callAction('export');
        $effects = $component->effects;
        $download = $effects['download'] ?? null;

        return $download === null ? '' : base64_decode($download['content']);
    }

    public function test_the_print_page_shows_the_order_for_an_admin(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');
        $order = Order::factory()->withItems([['name' => 'Lenovo ThinkPad', 'sku' => 'AX-4001', 'options' => [['label' => 'RAM', 'choice' => '32 GB']], 'qty' => 2]])
            ->withCompany('Алфа ЕООД')->create(['number' => 'AX-1234567']);
        $order = $order->fresh();

        $this->get(route('filament.admin.orders.print', $order))
            ->assertOk()
            ->assertSee('<title>Поръчка AX-1234567</title>', false)
            ->assertSee('Поръчка #AX-1234567')
            ->assertSee('Lenovo ThinkPad')
            ->assertSee('RAM: 32 GB')
            ->assertSee('Общо с ДДС: '.Money::format($order->total_cents))
            ->assertSee('Алфа ЕООД')
            ->assertSee('window.print()', false);
    }

    public function test_the_print_page_is_not_for_guests_or_customers(): void
    {
        $order = Order::factory()->create();
        $url = route('filament.admin.orders.print', $order);

        $this->get($url)->assertRedirect('/admin/login');
        $this->actingAs(Customer::factory()->create(), 'customer')->get($url)->assertRedirect('/admin/login');
    }

    public function test_the_edit_page_has_a_print_action_opening_a_new_tab(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
        $order = Order::factory()->create();

        Livewire::test(EditOrder::class, ['record' => $order->getKey()])
            ->assertActionExists('print')
            ->assertActionHasUrl('print', route('filament.admin.orders.print', $order))
            ->assertActionShouldOpenUrlInNewTab('print');
    }
}
