<?php

namespace Tests\Feature\Inquiries;

use App\Enums\BasketKind;
use App\Enums\ContactSubject;
use App\Enums\SiteType;
use App\Mail\InquiryReceivedMail;
use App\Mail\NewInquiryMail;
use App\Models\BasketItem;
use App\Models\Inquiry;
use App\Models\InquiryItem;
use App\Models\Pack;
use App\Support\Money;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Tests\Feature\Baskets\BasketTestCase;

class InquiryMailTest extends BasketTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        RateLimiter::clear('public-forms');
        config(['shop.notify_email' => 'shop@astex.test']);
    }

    private function submit(string $kind, array $body)
    {
        return $this->asGuest()->postJson("/api/inquiries/{$kind}", $body);
    }

    private function contactBody(array $over = []): array
    {
        return array_merge(['name' => 'Иван', 'email' => 'Ivan@Example.bg', 'subject' => 'service', 'message' => 'Здравейте'], $over);
    }

    public function test_both_mails_are_queued_with_recipients_and_subjects_containing_the_number(): void
    {
        $number = $this->submit('contact', $this->contactBody())->assertCreated()->json('number');

        Mail::assertQueued(InquiryReceivedMail::class, fn ($m) => $m->hasTo('ivan@example.bg')
            && $m->hasSubject("Получихме вашето запитване {$number}"));
        Mail::assertQueued(NewInquiryMail::class, fn ($m) => $m->hasTo('shop@astex.test')
            && $m->hasSubject("Ново запитване {$number} – Съобщение"));
        Mail::assertQueuedCount(2);
    }

    public function test_no_shop_mail_when_the_notify_address_is_empty(): void
    {
        config(['shop.notify_email' => null]);

        $this->submit('contact', $this->contactBody())->assertCreated();

        Mail::assertQueued(InquiryReceivedMail::class);
        Mail::assertNotQueued(NewInquiryMail::class);
    }

    public function test_a_honeypot_hit_sends_nothing(): void
    {
        $this->submit('contact', $this->contactBody(['website' => 'x']))->assertCreated();

        Mail::assertNothingQueued();
    }

    public function test_a_rejected_submission_sends_nothing(): void
    {
        $this->submit('contact', [])->assertUnprocessable();

        Mail::assertNothingQueued();
    }

    public function test_every_kind_sends_mail(): void
    {
        $this->submit('website', ['name' => 'А', 'email' => 'a@example.bg', 'site_type' => 'shop', 'message' => 'м'])->assertCreated();
        $this->submit('question', ['name' => 'А', 'email' => 'a@example.bg', 'product_id' => $this->product('AX-1008')->id, 'message' => 'м'])->assertCreated();
        $this->submit('quote', ['name' => 'А', 'email' => 'a@example.bg', 'phone' => '+359 88 111 2222', 'message' => 'м'])->assertCreated();

        Mail::assertQueuedCount(6);
    }

    public function test_the_quote_mails_list_items_with_the_indicative_total(): void
    {
        $basket = $this->basket(BasketKind::Quote);
        $this->line($basket, 'AX-1001', 5, $this->choices('AX-1001', ['32 GB', '512 GB SSD']));
        $this->line($basket, 'AX-1008', 1);
        $pack = Pack::query()->visible()->ordered()->firstOrFail();
        BasketItem::create([
            'basket_id' => $basket->id, 'item_type' => BasketItem::TYPE_PACK, 'pack_id' => $pack->id,
            'choice_ids' => [], 'config_key' => '', 'qty' => 2,
        ]);

        $this->submit('quote', ['name' => 'Мария', 'email' => 'm@example.bg', 'phone' => '+359 88 111 2222'])->assertCreated();

        $inquiry = Inquiry::query()->with('items')->firstOrFail();
        $laptop = $inquiry->items->firstWhere('sku', 'AX-1001');
        $laptopLine = (int) round($laptop->unit_base_cents * 0.97) * 5; // qty 5 → −3 %
        $onRequest = $this->product('AX-1008')->price()->selling;
        $total = Money::format($laptopLine + $onRequest);

        foreach ([InquiryReceivedMail::class, NewInquiryMail::class] as $class) {
            $html = (new $class($inquiry))->render();
            $this->assertStringContainsString($laptop->name, $html);
            $this->assertStringContainsString(Money::format($laptopLine), $html);
            $this->assertStringContainsString(Money::format($onRequest), $html);
            $this->assertStringContainsString($pack->name, $html);
            $this->assertStringContainsString('по оферта', $html);
            $this->assertStringContainsString("Ориентировъчна стойност без ДДС (с отстъпките за количество): {$total}", $html);
            $this->assertStringContainsString('Окончателните цени се потвърждават с индивидуална оферта.', $html);
        }
    }

    public function test_the_customer_mail_has_the_greeting_number_signature_and_kind_summary(): void
    {
        config(['shop.notify_email' => null]);

        $site = Inquiry::factory()->website(SiteType::Shop)->create(['name' => 'Петър', 'number' => 'RQ-1234567']);
        $html = (new InquiryReceivedMail($site))->render();
        $this->assertStringContainsString('Здравейте, Петър,', $html);
        $this->assertStringContainsString('RQ-1234567', $html);
        $this->assertStringContainsString('Ще се свържем с вас до 1 работен ден.', $html);
        $this->assertStringContainsString('Вид сайт: Онлайн магазин', $html);
        $this->assertStringContainsString('Астекс Технолоджис ЕООД', $html);
        $this->assertStringContainsString('office@astex.example', $html);

        $product = $this->product('AX-1008');
        $question = Inquiry::factory()->question($product)->create();
        $html = (new InquiryReceivedMail($question))->render();
        $this->assertStringContainsString('Относно продукт: '.$product->name.' (Код: AX-1008)', $html);
        $this->assertStringContainsString($question->message, $html);

        $contact = Inquiry::factory()->contact(ContactSubject::Delivery)->create();
        $this->assertStringContainsString('Тема: Доставка', (new InquiryReceivedMail($contact))->render());
    }

    public function test_the_shop_mail_has_the_fields_the_admin_button_and_the_theme(): void
    {
        $product = $this->product('AX-1008');
        $inquiry = Inquiry::factory()->question($product)->create(['company' => 'Колев ЕООД', 'phone' => '+359 2 123 456']);

        $html = (new NewInquiryMail($inquiry))->render();

        $this->assertStringContainsString('Въпрос '.$inquiry->number, $html);
        $this->assertStringContainsString('Колев ЕООД', $html);
        $this->assertStringContainsString('+359 2 123 456', $html);
        $this->assertStringContainsString('Отвори в админ панела', $html);
        $this->assertStringContainsString('/inquiries/'.$inquiry->id, $html);
        $this->assertStringContainsString('/produkt/'.$product->slug, $html);
        $this->assertStringContainsString('#5038c4', $html);
    }

    public function test_visitor_text_cannot_inject_markup_or_links(): void
    {
        $inquiry = Inquiry::factory()->contact()->create([
            'name' => '<b>Хакер</b>',
            'message' => "[клик](http://evil.example)\n<script>alert(1)</script> <img src=x onerror=1>",
        ]);

        foreach ([InquiryReceivedMail::class, NewInquiryMail::class] as $class) {
            $html = (new $class($inquiry))->render();
            $this->assertStringNotContainsString('href="http://evil.example"', $html);
            $this->assertStringNotContainsString('<script>', $html);
            $this->assertStringNotContainsString('<b>Хакер</b>', $html);
            $this->assertStringNotContainsString('<img src=x', $html);
            $this->assertStringContainsString('клик', $html);
        }
    }

    public function test_item_cells_are_escaped_too(): void
    {
        $inquiry = Inquiry::factory()->quote()->create();
        InquiryItem::factory()->create([
            'inquiry_id' => $inquiry->id, 'name' => 'A | B <i>x</i>', 'config' => '[l](http://evil.example)', 'qty' => 1,
        ]);

        $html = (new NewInquiryMail($inquiry))->render();

        $this->assertStringNotContainsString('<i>x</i>', $html);
        $this->assertStringNotContainsString('href="http://evil.example"', $html);
        $this->assertStringContainsString('A | B', html_entity_decode($html));
    }

    public function test_a_mail_error_never_fails_the_request(): void
    {
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('smtp down'));

        $this->submit('contact', $this->contactBody())->assertCreated();

        $this->assertSame(1, Inquiry::count());
    }
}
