<?php

namespace Tests\Feature\Inquiries;

use App\Enums\BasketKind;
use App\Enums\InquiryKind;
use App\Enums\InquiryStatus;
use App\Enums\SiteType;
use App\Models\BasketItem;
use App\Models\Inquiry;
use App\Models\Pack;
use App\Models\ProductOptionChoice;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Tests\Feature\Baskets\BasketTestCase;

class InquiryApiTest extends BasketTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        RateLimiter::clear('public-forms');
    }

    /** @param  array<string, mixed>  $body */
    private function submit(string $kind, array $body)
    {
        return $this->asGuest()->postJson("/api/inquiries/{$kind}", $body);
    }

    private function quoteBody(array $over = []): array
    {
        return array_merge(['name' => 'Мария Георгиева', 'email' => 'Maria@Example.BG', 'phone' => '+359 88 123 4567'], $over);
    }

    public function test_a_contact_inquiry_is_stored_with_the_initial_event(): void
    {
        $this->submit('contact', [
            'name' => '  Иван Иванов ', 'company' => '', 'email' => 'Ivan@Example.bg', 'subject' => 'delivery',
            'message' => ' Кога доставяте? ',
        ])->assertCreated()->assertJsonPath('kind', 'contact')
            ->assertJsonPath('number', Inquiry::query()->firstOrFail()->number);

        $inquiry = Inquiry::query()->with('events')->firstOrFail();
        $this->assertMatchesRegularExpression('/^RQ-\d{7}$/', $inquiry->number);
        $this->assertSame(InquiryKind::Contact, $inquiry->kind);
        $this->assertSame(InquiryStatus::New, $inquiry->status);
        $this->assertSame('Иван Иванов', $inquiry->name);
        $this->assertNull($inquiry->company);
        $this->assertSame('ivan@example.bg', $inquiry->email);
        $this->assertSame('delivery', $inquiry->subject->value);
        $this->assertSame('Кога доставяте?', $inquiry->message);
        $this->assertNull($inquiry->customer_id);
        $this->assertCount(1, $inquiry->events);
        $this->assertSame(['status', '', 'new', 'Система'], [
            $inquiry->events[0]->type, $inquiry->events[0]->from, $inquiry->events[0]->to, $inquiry->events[0]->by_name,
        ]);
    }

    public function test_a_website_inquiry_stores_the_site_type_and_an_optional_phone(): void
    {
        $this->submit('website', [
            'name' => 'Петър', 'email' => 'p@example.bg', 'site_type' => 'shop', 'message' => 'Искаме магазин.',
        ])->assertCreated()->assertJsonPath('kind', 'website');

        $inquiry = Inquiry::query()->firstOrFail();
        $this->assertSame(SiteType::Shop, $inquiry->site_type);
        $this->assertNull($inquiry->phone);
    }

    public function test_a_question_is_linked_to_the_visible_product(): void
    {
        $product = $this->product('AX-1008');

        $this->submit('question', [
            'name' => 'Елена', 'email' => 'e@example.bg', 'product_id' => $product->id, 'message' => 'Има ли го?',
        ])->assertCreated()->assertJsonPath('kind', 'question');

        $this->assertSame($product->id, Inquiry::query()->firstOrFail()->product_id);
    }

    public function test_a_question_about_an_archived_product_is_refused(): void
    {
        $product = $this->product('AX-1008');
        $product->update(['is_archived' => true]);

        $this->submit('question', [
            'name' => 'Елена', 'email' => 'e@example.bg', 'product_id' => $product->id, 'message' => 'Има ли го?',
        ])->assertUnprocessable()->assertJsonPath('errors.product_id.0', 'Продуктът не е наличен.');

        $this->assertSame(0, Inquiry::count());
    }

    public function test_a_question_without_a_product_id_or_with_an_unknown_one_is_refused(): void
    {
        $base = ['name' => 'Елена', 'email' => 'e@example.bg', 'message' => 'Има ли го?'];

        $this->submit('question', $base)->assertJsonValidationErrors('product_id');
        $this->submit('question', $base + ['product_id' => 99999999])
            ->assertJsonPath('errors.product_id.0', 'Продуктът не е наличен.');
    }

    public function test_required_fields_and_formats_are_validated_in_bulgarian(): void
    {
        $this->submit('contact', [])->assertUnprocessable()
            ->assertJsonPath('errors.name.0', 'Попълнете „Име“.')
            ->assertJsonPath('errors.email.0', 'Попълнете „Имейл“.')
            ->assertJsonPath('errors.subject.0', 'Попълнете „Тема“.')
            ->assertJsonPath('errors.message.0', 'Попълнете „Съобщение“.');

        $this->submit('contact', ['name' => 'А', 'email' => 'not-an-email', 'subject' => 'x', 'message' => 'м'])
            ->assertJsonValidationErrors(['email', 'subject']);

        $this->submit('website', ['name' => 'А', 'email' => 'a@example.bg', 'site_type' => 'blog', 'message' => 'м', 'phone' => 'abc'])
            ->assertJsonValidationErrors(['site_type', 'phone'])
            ->assertJsonPath('errors.phone.0', 'Въведете валиден телефон за „Телефон“.');

        $this->submit('contact', ['name' => 'А', 'email' => 'a@example.bg', 'subject' => 'other', 'message' => str_repeat('я', 5001)])
            ->assertJsonValidationErrors('message');
    }

    public function test_the_quote_phone_is_required_and_must_match_the_pattern(): void
    {
        $this->submit('quote', $this->quoteBody(['phone' => null, 'message' => 'Нужна ми е оферта.']))
            ->assertJsonValidationErrors('phone');
        $this->submit('quote', $this->quoteBody(['phone' => 'abc', 'message' => 'Нужна ми е оферта.']))
            ->assertJsonPath('errors.phone.0', 'Въведете валиден телефон за „Телефон“.');
        $this->submit('quote', $this->quoteBody(['phone' => '12345', 'message' => 'Нужна ми е оферта.']))
            ->assertJsonValidationErrors('phone');
    }

    public function test_a_quote_without_items_needs_a_message(): void
    {
        $this->submit('quote', $this->quoteBody())->assertUnprocessable()
            ->assertJsonPath('errors.message.0', 'Попълнете „Какво ви е необходимо?“.');

        $this->submit('quote', $this->quoteBody(['message' => 'Търся 10 лаптопа.']))->assertCreated();

        $inquiry = Inquiry::query()->with('items')->firstOrFail();
        $this->assertCount(0, $inquiry->items);
        $this->assertSame('maria@example.bg', $inquiry->email);
    }

    public function test_a_quote_with_items_needs_no_message(): void
    {
        $this->line($this->basket(BasketKind::Quote), 'AX-1008');

        $this->submit('quote', $this->quoteBody())->assertCreated()->assertJsonPath('kind', 'quote');
        $this->assertNull(Inquiry::query()->firstOrFail()->message);
    }

    public function test_only_unavailable_lines_still_require_a_message(): void
    {
        $basket = $this->basket(BasketKind::Quote);
        $this->line($basket, 'AX-1008');
        $this->product('AX-1008')->update(['is_archived' => true]);

        $this->submit('quote', $this->quoteBody())->assertJsonValidationErrors('message');
    }

    public function test_the_quote_snapshots_priced_lines_packs_and_clears_the_basket(): void
    {
        $basket = $this->basket(BasketKind::Quote);
        $choiceIds = $this->choices('AX-1001', ['32 GB', '512 GB SSD']);
        $this->line($basket, 'AX-1001', 5, $choiceIds);
        $this->line($basket, 'AX-1003', 2);
        $this->line($basket, 'AX-1008');
        $this->line($basket, 'AX-1004');
        $this->product('AX-1004')->update(['is_archived' => true]);
        $pack = Pack::query()->visible()->ordered()->firstOrFail();
        BasketItem::create([
            'basket_id' => $basket->id, 'item_type' => BasketItem::TYPE_PACK, 'pack_id' => $pack->id,
            'choice_ids' => [], 'config_key' => '', 'qty' => 3,
        ]);
        $hidden = Pack::query()->visible()->ordered()->skip(1)->firstOrFail();
        BasketItem::create([
            'basket_id' => $basket->id, 'item_type' => BasketItem::TYPE_PACK, 'pack_id' => $hidden->id,
            'choice_ids' => [], 'config_key' => '', 'qty' => 1,
        ]);
        $hidden->update(['is_hidden' => true]);

        $this->submit('quote', $this->quoteBody(['message' => 'Спешно.']))->assertCreated();

        $inquiry = Inquiry::query()->with('items')->firstOrFail();
        $items = $inquiry->items->keyBy(fn ($i) => $i->sku ?? 'pack');

        $this->assertSame(['AX-1001', 'AX-1003', 'AX-1008', 'pack'], $inquiry->items->map(fn ($i) => $i->sku ?? 'pack')->all());
        $this->assertSame([0, 1, 2, 3], $inquiry->items->pluck('position')->all());

        $extras = ProductOptionChoice::query()->whereIn('id', $choiceIds)->get();
        $line = $items['AX-1001'];
        $this->assertSame('product', $line->item_type);
        $this->assertSame(5, $line->qty);
        $this->assertSame($this->product('AX-1001')->price()->selling + $extras->sum('extra_cents'), $line->unit_base_cents);
        $this->assertEqualsCanonicalizing(['32 GB', '512 GB SSD'], array_column($line->options, 'choice'));
        $this->assertSame($extras->sum('extra_cents'), array_sum(array_column($line->options, 'extra_cents')));
        $this->assertNotNull($line->product_id);

        $this->assertSame($this->product('AX-1003')->price()->selling, $items['AX-1003']->unit_base_cents);
        $this->assertSame([], $items['AX-1003']->options);
        $this->assertNull($items['AX-1003']->config);

        $this->assertSame($this->product('AX-1008')->price()->selling, $items['AX-1008']->unit_base_cents);

        $packLine = $items['pack'];
        $this->assertSame('pack', $packLine->item_type);
        $this->assertSame($pack->id, $packLine->pack_id);
        $this->assertSame($pack->name, $packLine->name);
        $this->assertSame(3, $packLine->qty);
        $this->assertNull($packLine->unit_base_cents);
        $this->assertNull($packLine->sku);

        $this->assertSame(0, BasketItem::query()->where('basket_id', $basket->id)->count());
        $this->asGuest()->getJson('/api/baskets')->assertJsonPath('quote.items', []);
    }

    public function test_a_failed_validation_keeps_the_quote_list(): void
    {
        $basket = $this->basket(BasketKind::Quote);
        $this->line($basket, 'AX-1008');

        $this->submit('quote', $this->quoteBody(['phone' => 'abc']))->assertUnprocessable();

        $this->assertSame(1, BasketItem::query()->where('basket_id', $basket->id)->count());
        $this->assertSame(0, Inquiry::count());
    }

    public function test_the_honeypot_gets_a_fake_success_and_nothing_is_stored(): void
    {
        Log::spy();

        $this->submit('contact', [
            'name' => 'Бот', 'email' => 'bot@example.bg', 'subject' => 'other', 'message' => 'спам', 'website' => 'http://spam.example',
        ])->assertCreated()->assertExactJson(['number' => 'RQ-0000000', 'kind' => 'contact']);

        // Invalid fields do not reveal the trap either.
        $this->submit('quote', ['website' => 'x'])->assertCreated()->assertJsonPath('number', 'RQ-0000000');

        $this->assertSame(0, Inquiry::count());
        Log::shouldHaveReceived('info')->twice();
    }

    public function test_a_honeypot_quote_does_not_empty_the_basket(): void
    {
        $basket = $this->basket(BasketKind::Quote);
        $this->line($basket, 'AX-1008');

        $this->submit('quote', $this->quoteBody(['website' => 'x']))->assertCreated();

        $this->assertSame(1, BasketItem::query()->where('basket_id', $basket->id)->count());
    }

    public function test_the_sixth_submission_in_a_minute_returns_429(): void
    {
        for ($i = 1; $i <= 5; $i++) {
            $this->submit('contact', ['name' => 'А', 'email' => "a{$i}@example.bg", 'subject' => 'other', 'message' => 'м'])->assertCreated();
        }

        $this->submit('contact', ['name' => 'А', 'email' => 'a6@example.bg', 'subject' => 'other', 'message' => 'м'])
            ->assertStatus(429)
            ->assertJsonPath('message', 'Твърде много опити. Опитайте отново по-късно.');
        $this->assertSame(5, Inquiry::count());
    }

    public function test_the_limit_is_shared_by_all_four_endpoints(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->submit('website', [])->assertUnprocessable();
        }

        $this->submit('question', [])->assertStatus(429);
        $this->submit('quote', [])->assertStatus(429);
    }
}
