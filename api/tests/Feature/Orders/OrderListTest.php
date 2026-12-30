<?php

namespace Tests\Feature\Orders;

use App\Enums\OrderStatus;
use App\Filament\Resources\OrderResource;
use App\Filament\Resources\OrderResource\Pages\ListOrders;
use App\Filament\Support\NavBadge;
use App\Models\Admin;
use App\Models\Customer;
use App\Models\Order;
use App\Services\Orders\OrderLinks;
use App\Support\Money;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class OrderListTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs(Admin::factory()->create(), 'admin');
        Filament::setCurrentPanel('admin');
    }

    public function test_the_default_filter_shows_only_placed_orders(): void
    {
        $placed = Order::factory()->create();
        $shipped = Order::factory()->status(OrderStatus::Shipped)->create();
        $cancelled = Order::factory()->status(OrderStatus::Cancelled)->create();

        Livewire::test(ListOrders::class)
            ->assertCanSeeTableRecords([$placed])
            ->assertCanNotSeeTableRecords([$shipped, $cancelled]);
    }

    public function test_the_status_filter_can_show_every_status_or_one(): void
    {
        $placed = Order::factory()->create();
        $shipped = Order::factory()->status(OrderStatus::Shipped)->create();

        Livewire::test(ListOrders::class)
            ->filterTable('status', OrderResource::ALL_STATUSES)
            ->assertCanSeeTableRecords([$placed, $shipped])
            ->filterTable('status', 'shipped')
            ->assertCanSeeTableRecords([$shipped])
            ->assertCanNotSeeTableRecords([$placed]);
    }

    public function test_clear_resets_every_filter_including_status_and_search(): void
    {
        $placed = Order::factory()->create(['customer_name' => 'Анна Иванова']);
        $shipped = Order::factory()->status(OrderStatus::Shipped)->create(['customer_name' => 'Борис Георгиев']);

        Livewire::test(ListOrders::class)
            ->filterTable('period', ['from' => '2030-01-01', 'until' => null])
            ->searchTable('Анна')
            ->call('resetTableFiltersForm')
            ->assertSet('tableSearch', '')
            ->assertSet('tableFilters.status.value', OrderResource::ALL_STATUSES)
            ->assertCanSeeTableRecords([$placed, $shipped]);
    }

    public function test_search_by_number_digits_prefix_and_by_product_name(): void
    {
        $byNumber = Order::factory()->create(['number' => 'AX-1234567', 'phone' => '+359 88 000 1111']);
        $byProduct = Order::factory()->withItems([['name' => 'Lenovo ThinkPad E16', 'sku' => 'AX-4001']])->create(['number' => 'AX-7654321', 'phone' => '+359 88 000 1111']);
        $other = Order::factory()->create(['number' => 'AX-9999999', 'phone' => '+359 88 000 1111']);

        Livewire::test(ListOrders::class)
            ->searchTable('#123')
            ->assertCanSeeTableRecords([$byNumber])
            ->assertCanNotSeeTableRecords([$byProduct, $other])
            ->searchTable('thinkpad')
            ->assertCanSeeTableRecords([$byProduct])
            ->assertCanNotSeeTableRecords([$byNumber, $other]);
    }

    public function test_the_date_filter_uses_sofia_calendar_days_inclusive(): void
    {
        // 23:30 UTC on 30 Dec is 01:30 on 31 Dec in Sofia (UTC+2).
        $late = Order::factory()->create(['created_at' => '2026-12-30 23:30:00']);
        $earlier = Order::factory()->create(['created_at' => '2026-12-30 21:59:59']);
        $later = Order::factory()->create(['created_at' => '2026-12-31 22:00:00']);

        Livewire::test(ListOrders::class)
            ->filterTable('period', ['from' => '2026-12-31', 'until' => '2026-12-31'])
            ->assertCanSeeTableRecords([$late])
            ->assertCanNotSeeTableRecords([$earlier, $later]);
    }

    public function test_columns_show_client_lines_item_count_city_total_and_status(): void
    {
        $order = Order::factory()->withItems([['qty' => 2], ['qty' => 3]])->withCompany('Алфа ЕООД')->create([
            'customer_name' => 'Иван Петров',
            'email' => 'ivan@example.bg',
            'city' => 'Пловдив',
        ]);

        Livewire::test(ListOrders::class)
            ->assertTableColumnStateSet('customer_name', 'Иван Петров', $order)
            ->assertTableColumnStateSet('items_qty_sum', '5 бр.', $order)
            ->assertSee('Алфа ЕООД · +359 88 123 4567 · ivan@example.bg')
            ->assertSee('Пловдив')
            ->assertSee('#'.$order->number)
            ->assertSee('Нова')
            ->assertSee(Money::format($order->fresh()->total_cents));
    }

    public function test_client_falls_back_to_email_then_a_dash(): void
    {
        $this->assertSame('a@b.bg', OrderResource::clientName(new Order(['customer_name' => '', 'email' => 'a@b.bg'])));
        $this->assertSame('—', OrderResource::clientName(new Order(['customer_name' => '', 'email' => ''])));
        $this->assertSame('Фирма · 088', OrderResource::clientDetails(new Order(['company' => 'Фирма', 'phone' => '088', 'email' => ''])));
    }

    public function test_the_counter_uses_the_singular_for_one(): void
    {
        $this->assertSame('1 поръчка', OrderResource::counter(1));
        $this->assertSame('0 поръчки', OrderResource::counter(0));
        $this->assertSame('3 поръчки', OrderResource::counter(3));

        Order::factory()->count(2)->create();
        Livewire::test(ListOrders::class)->assertSee('2 поръчки');
    }

    public function test_the_empty_state_depends_on_whether_filters_are_default(): void
    {
        Livewire::test(ListOrders::class)
            ->assertSee('Няма нови поръчки.')
            ->assertSee('Променете филтрите или обновете списъка.')
            ->filterTable('status', 'shipped')
            ->assertSee('Няма поръчки по избраните филтри.')
            ->assertDontSee('Няма нови поръчки.');
    }

    public function test_the_badge_counts_placed_orders(): void
    {
        Order::factory()->count(2)->create();
        Order::factory()->status(OrderStatus::Shipped)->create();
        NavBadge::forget('orders.placed');

        $this->assertSame('2', OrderResource::getNavigationBadge());
        $this->assertSame('2 нови', OrderResource::getNavigationBadgeTooltip());
    }

    public function test_orders_cannot_be_created_or_deleted_and_the_edit_page_opens(): void
    {
        $order = Order::factory()->create();

        $this->assertFalse(OrderResource::canCreate());
        $this->assertFalse(OrderResource::canDelete($order));
        $this->get(OrderResource::getUrl('edit', ['record' => $order]))->assertOk()->assertSee('Поръчка #'.$order->number);
        $this->get(OrderResource::getUrl('index'))->assertOk()->assertSee('Поръчки');
    }

    public function test_the_mail_link_points_to_the_admin_edit_page(): void
    {
        $order = Order::factory()->create();

        $this->assertSame(OrderResource::getUrl('edit', ['record' => $order], panel: 'admin'), app(OrderLinks::class)->adminUrl($order));
    }

    public function test_guests_and_customers_are_sent_to_the_admin_login(): void
    {
        auth('admin')->logout();
        $this->get('/admin/orders')->assertRedirect('/admin/login');

        $this->actingAs(Customer::factory()->create(), 'customer')->get('/admin/orders')->assertRedirect('/admin/login');
    }
}
