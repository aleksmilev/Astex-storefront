<?php

namespace Tests\Feature\Orders;

use App\Enums\OrderEventType;
use App\Enums\OrderStatus;
use App\Events\OrderStatusChanged;
use App\Filament\Resources\OrderResource\Pages\EditOrder;
use App\Filament\Support\StaleRecordException;
use App\Mail\OrderStatusChangedMail;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\Order;
use App\Support\OrderEventText;
use App\Support\SofiaDate;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Livewire\Livewire;
use Tests\TestCase;

class OrderProcessingTest extends TestCase
{
    use RefreshDatabase;

    private Admin $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = Admin::factory()->create(['name' => 'Мария Админ']);
        $this->actingAs($this->admin, 'admin');
        Filament::setCurrentPanel('admin');
        config(['shop.notify_email' => 'shop@example.test']);
    }

    private function page(Order $order)
    {
        return Livewire::test(EditOrder::class, ['record' => $order->getKey()]);
    }

    private function order(array $attributes = []): Order
    {
        return Order::factory()->withItems()->withInitialEvent()->create(['number' => 'AX-1234567', ...$attributes]);
    }

    public function test_the_detail_shows_title_items_totals_customer_data_and_history(): void
    {
        $customer = Customer::factory()->create(['email' => 'acc@example.test']);
        $order = Order::factory()->withItems([['name' => 'Lenovo ThinkPad', 'sku' => 'AX-4001', 'options' => [['label' => 'RAM', 'choice' => '32 GB']], 'qty' => 2]])
            ->withInitialEvent()->forCustomer($customer)->withCompany('Алфа ЕООД', '123456789')
            ->create(['number' => 'AX-1234567', 'phone' => '+359 88 123 4567', 'notes' => 'Звънете преди доставка']);

        $this->page($order)
            ->assertSee('Поръчка #AX-1234567')
            ->assertSee('Получена на '.SofiaDate::format($order->created_at))
            ->assertSee('Lenovo ThinkPad')
            ->assertSee('AX-4001')
            ->assertSee('RAM: 32 GB')
            ->assertSee('2 бр.')
            ->assertSee('Стоки без ДДС')
            ->assertSee('Общо с ДДС')
            ->assertSee('href="tel:+359881234567"', false)
            ->assertSee('aria-label="Обади се на +359 88 123 4567"', false)
            ->assertSee('mailto:'.$order->email, false)
            ->assertSee('Доставка до адрес, София')
            ->assertSee('acc@example.test')
            ->assertSee('123456789')
            ->assertSee('Звънете преди доставка')
            ->assertSee('Система · Нова');
    }

    public function test_a_guest_order_shows_guest_and_a_missing_company_a_dash(): void
    {
        $this->page($this->order())->assertSee('Гост');
    }

    public function test_each_event_type_is_created_only_on_change(): void
    {
        $order = $this->order();

        $this->page($order)
            ->set('data.status', 'confirmed')
            ->set('data.shipment_ref', 'ECONT-1')
            ->set('data.is_paid', true)
            ->set('data.admin_note', 'Бележка')
            ->call('save')
            ->assertNotified('Поръчката е обновена.');

        $events = $order->events()->get();
        $this->assertEqualsCanonicalizing(
            [OrderEventType::Status, OrderEventType::Shipment, OrderEventType::Payment, OrderEventType::Note, OrderEventType::Status],
            $events->pluck('type')->all(),
        );
        $byType = $events->keyBy(fn ($e) => $e->type->value.($e->by_name === 'Система' ? '-sys' : ''));
        $this->assertSame(['placed', 'confirmed'], [$byType['status']->from, $byType['status']->to]);
        $this->assertSame('ECONT-1', $byType['shipment']->to);
        $this->assertSame('Платена', $byType['payment']->to);
        $this->assertSame('Бележката е променена', $byType['note']->to);
        $this->assertSame([$this->admin->id, 'Мария Админ'], [$byType['status']->admin_id, $byType['status']->by_name]);
    }

    public function test_changing_only_the_proforma_makes_an_audit_entry_but_no_event(): void
    {
        $order = $this->order();

        $this->page($order)->set('data.proforma_number', ' PF-77 ')->call('save');

        $this->assertSame('PF-77', $order->fresh()->proforma_number);
        $this->assertSame(1, $order->events()->count());
        $this->assertSame('Обновена поръчка #AX-1234567', AuditLog::query()->latest('id')->first()->summary);
    }

    public function test_no_change_means_no_events_no_audit_and_no_new_updated_at(): void
    {
        $order = $this->order();
        $before = $order->fresh()->updated_at->format('Y-m-d H:i:s.u');

        $this->page($order)->call('save')->assertNotified('Поръчката е обновена.');

        $this->assertSame(1, $order->events()->count());
        $this->assertSame(0, AuditLog::query()->where('entity_type', 'order')->count());
        $this->assertSame($before, $order->fresh()->updated_at->format('Y-m-d H:i:s.u'));
    }

    public function test_audit_summaries_are_exact(): void
    {
        $order = $this->order();

        $this->page($order)->set('data.status', 'confirmed')->call('save');
        $audit = AuditLog::query()->latest('id')->first();
        $this->assertSame('Поръчка #AX-1234567: Нова → Потвърдена', $audit->summary);
        $this->assertSame(['status', 'order', (string) $order->id, 'Мария Админ'], [$audit->action, $audit->entity_type, $audit->entity_id, $audit->admin_name]);
        $this->assertEquals(['status' => ['from' => 'placed', 'to' => 'confirmed']], $audit->changes);

        $this->page($order->fresh())->set('data.admin_note', 'Нещо')->call('save');
        $this->assertSame('Обновена поръчка #AX-1234567', AuditLog::query()->latest('id')->first()->summary);
        $this->assertSame(2, AuditLog::query()->where('entity_type', 'order')->count());
    }

    public function test_paid_on_is_filled_with_sofia_today_when_marked_paid_and_cleared_when_unpaid(): void
    {
        $order = $this->order();

        $this->page($order)->set('data.is_paid', true)->call('save');
        $this->assertTrue($order->fresh()->is_paid);
        $this->assertSame(SofiaDate::today(), $order->fresh()->paid_on->toDateString());

        $this->page($order->fresh())->set('data.is_paid', false)->call('save');
        $this->assertFalse($order->fresh()->is_paid);
        $this->assertNull($order->fresh()->paid_on);
    }

    public function test_an_explicit_paid_on_date_is_kept(): void
    {
        $order = $this->order();

        $this->page($order)->set('data.is_paid', true)->set('data.paid_on', '2026-12-01')->call('save');

        $this->assertSame('2026-12-01', $order->fresh()->paid_on->toDateString());
    }

    public function test_a_stale_form_is_refused_and_nothing_is_written(): void
    {
        $order = $this->order();
        $page = $this->page($order);

        $order->update(['admin_note' => 'От другия таб']);

        $page->set('data.status', 'confirmed')->call('save')->assertNotified(StaleRecordException::MESSAGE);

        $order->refresh();
        $this->assertSame(OrderStatus::Placed, $order->status);
        $this->assertSame('От другия таб', $order->admin_note);
        $this->assertSame(1, $order->events()->count());
        $this->assertSame(0, AuditLog::query()->where('entity_type', 'order')->count());
    }

    public function test_two_saves_from_one_page_work_because_the_token_is_refreshed(): void
    {
        $order = $this->order();

        $this->page($order)
            ->set('data.status', 'confirmed')->call('save')
            ->set('data.status', 'processing')->call('save')
            ->assertNotified('Поръчката е обновена.');

        $this->assertSame(OrderStatus::Processing, $order->fresh()->status);
    }

    public function test_a_note_over_2000_characters_is_refused_with_the_bulgarian_message(): void
    {
        $order = $this->order();

        $this->page($order)
            ->set('data.admin_note', str_repeat('а', 2001))
            ->call('save')
            ->assertHasFormErrors(['admin_note' => 'max'], 'form')
            ->assertSee('„Вътрешна бележка“ е твърде дълго.');

        $this->assertNull($order->fresh()->admin_note);
    }

    public function test_shipment_and_proforma_have_length_limits(): void
    {
        $this->page($this->order())
            ->set('data.shipment_ref', str_repeat('1', 121))
            ->set('data.proforma_number', str_repeat('1', 41))
            ->call('save')
            ->assertHasFormErrors(['shipment_ref' => 'max', 'proforma_number' => 'max'], 'form');
    }

    public function test_the_status_mail_is_queued_only_when_ticked_and_the_status_notifies(): void
    {
        Mail::fake();
        $order = $this->order(['shipment_ref' => null]);

        $this->page($order)->set('data.status', 'shipped')->set('data.shipment_ref', 'ECONT-9')->set('data.notify_customer', true)->call('save');

        Mail::assertQueued(OrderStatusChangedMail::class, fn (OrderStatusChangedMail $m) => $m->hasTo($order->email) && $m->order->shipment_ref === 'ECONT-9');
    }

    public function test_no_mail_when_not_ticked_or_when_the_status_does_not_notify(): void
    {
        Event::fake([OrderStatusChanged::class]);
        $order = $this->order();

        $this->page($order)->set('data.status', 'confirmed')->set('data.notify_customer', false)->call('save');
        $this->page($order->fresh())->set('data.status', 'processing')->set('data.notify_customer', true)->call('save');
        $this->page($order->fresh())->set('data.notify_customer', true)->set('data.admin_note', 'само бележка')->call('save');

        Event::assertNotDispatched(OrderStatusChanged::class);
    }

    public function test_the_notify_checkbox_is_visible_only_for_a_changed_notifying_status(): void
    {
        $order = $this->order();

        $this->page($order)
            ->assertFormFieldHidden('notify_customer', 'form')
            ->set('data.status', 'processing')->assertFormFieldHidden('notify_customer', 'form')
            ->set('data.status', 'confirmed')->assertFormFieldVisible('notify_customer', 'form')
            ->set('data.status', 'shipped')->assertFormFieldVisible('notify_customer', 'form')
            ->set('data.status', 'cancelled')->assertFormFieldVisible('notify_customer', 'form')
            ->set('data.status', 'placed')->assertFormFieldHidden('notify_customer', 'form');
    }

    public function test_the_status_mail_texts_per_status(): void
    {
        $confirmed = $this->order(['status' => OrderStatus::Confirmed, 'proforma_number' => 'PF-1']);
        $shipped = $this->order(['number' => 'AX-2222222', 'status' => OrderStatus::Shipped, 'shipment_ref' => 'ECONT-5']);
        $cancelled = $this->order(['number' => 'AX-3333333', 'status' => OrderStatus::Cancelled, 'admin_note' => 'тайна']);

        $mail = new OrderStatusChangedMail($confirmed);
        $this->assertSame('Поръчка AX-1234567 е потвърдена', $mail->envelope()->subject);
        $mail->assertSeeInHtml('Потвърдихме поръчката ви')->assertSeeInHtml('PF-1');

        $mail = new OrderStatusChangedMail($shipped);
        $this->assertSame('Поръчка AX-2222222 е изпратена', $mail->envelope()->subject);
        $mail->assertSeeInHtml('Поръчката ви')->assertSeeInHtml('е изпратена')->assertSeeInHtml('Номер на пратка: ECONT-5');

        $mail = new OrderStatusChangedMail($cancelled);
        $this->assertSame('Поръчка AX-3333333 е отказана', $mail->envelope()->subject);
        $mail->assertSeeInHtml('е отказана. Ако имате въпроси, свържете се с нас.')->assertDontSeeInHtml('тайна');
    }

    public function test_leaving_cancelled_or_delivered_asks_for_confirmation_first(): void
    {
        $order = $this->order(['status' => OrderStatus::Delivered]);

        $page = $this->page($order)->set('data.status', 'processing')->call('save');
        $this->assertSame(OrderStatus::Delivered, $order->fresh()->status);

        $page->assertActionMounted('confirmSave')->callMountedAction();
        $this->assertSame(OrderStatus::Processing, $order->fresh()->status);
    }

    public function test_other_moves_and_edits_of_a_cancelled_order_need_no_confirmation(): void
    {
        $order = $this->order(['status' => OrderStatus::Cancelled]);

        $this->page($order)->set('data.admin_note', 'ok')->call('save')->assertActionNotMounted('confirmSave');
        $this->assertSame('ok', $order->fresh()->admin_note);

        $placed = $this->order(['number' => 'AX-5555555']);
        $this->page($placed)->set('data.status', 'cancelled')->call('save')->assertActionNotMounted('confirmSave');
        $this->assertSame(OrderStatus::Cancelled, $placed->fresh()->status);
    }

    public function test_history_text_formats(): void
    {
        $order = $this->order();
        $mk = fn (string $type, ?string $from, ?string $to) => $order->events()->create([
            'type' => $type, 'from' => $from, 'to' => $to, 'by_name' => 'Мария', 'created_at' => now(),
        ]);

        $this->assertSame('Нова', OrderEventText::for($order->events()->get()->last()));
        $this->assertSame('Нова → Потвърдена', OrderEventText::for($mk('status', 'placed', 'confirmed')));
        $this->assertSame('Пратка: ECONT-1', OrderEventText::for($mk('shipment', null, 'ECONT-1')));
        $this->assertSame('Пратка: —', OrderEventText::for($mk('shipment', null, '—')));
        $this->assertSame('Платена', OrderEventText::for($mk('payment', null, 'Платена')));
        $this->assertSame('Бележката е променена', OrderEventText::for($mk('note', null, 'Бележката е променена')));
        $this->assertMatchesRegularExpression('/^\d{2}\.\d{2}\.\d{2}, \d{2}:\d{2} · Мария · Пратка: —$/', OrderEventText::line($mk('shipment', null, '—')));
    }

    public function test_the_history_is_listed_newest_first(): void
    {
        $order = $this->order();
        $order->events()->create(['type' => 'shipment', 'from' => null, 'to' => 'ZZ-1', 'by_name' => 'Мария', 'created_at' => now()->addMinute()]);

        $this->page($order)->assertSeeInOrder(['Пратка: ZZ-1', 'Система · Нова']);
    }
}
