<?php

namespace Tests\Feature\Newsletter;

use App\Enums\NewsletterStatus;
use App\Mail\NewsletterConfirmation;
use App\Models\NewsletterSubscriber;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class NewsletterApiTest extends TestCase
{
    use RefreshDatabase;

    private const SUCCESS = 'Изпратихме ви имейл за потвърждение на абонамента.';

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config(['app.frontend_url' => 'https://shop.test']);
    }

    public function test_a_new_email_becomes_pending_with_a_token_and_gets_the_confirmation(): void
    {
        $this->postJson('/api/newsletter', ['email' => ' Ivan@Example.BG '])
            ->assertOk()
            ->assertExactJson(['message' => self::SUCCESS]);

        $subscriber = NewsletterSubscriber::sole();
        $this->assertSame('ivan@example.bg', $subscriber->email);
        $this->assertSame(NewsletterStatus::Pending, $subscriber->status);
        $this->assertSame(40, strlen($subscriber->token));
        $this->assertSame('127.0.0.1', $subscriber->ip);
        $this->assertSame('С абонамента приемате политиката за поверителност.', $subscriber->consent_text);

        Mail::assertQueued(NewsletterConfirmation::class, fn ($mail) => $mail->hasTo('ivan@example.bg')
            && $mail->token === $subscriber->token);
    }

    public function test_the_mail_links_point_at_the_api_on_the_public_domain(): void
    {
        $mail = new NewsletterConfirmation(str_repeat('a', 40));

        $mail->assertSeeInHtml('https://shop.test/api/newsletter/confirm/'.str_repeat('a', 40));
        $mail->assertSeeInHtml('https://shop.test/api/newsletter/unsubscribe/'.str_repeat('a', 40));
        $mail->assertSeeInHtml('Потвърждавам абонамента');
        $mail->assertSeeInHtml('Отписване');
        $this->assertSame('Потвърдете абонамента си за Astex', $mail->envelope()->subject);
    }

    public function test_a_filled_honeypot_answers_success_and_stores_nothing(): void
    {
        $this->postJson('/api/newsletter', ['email' => 'bot@example.bg', 'website' => 'http://spam.test'])
            ->assertOk()
            ->assertExactJson(['message' => self::SUCCESS]);

        $this->assertSame(0, NewsletterSubscriber::count());
        Mail::assertNothingQueued();
    }

    public function test_an_invalid_or_missing_email_is_rejected_in_bulgarian(): void
    {
        $this->postJson('/api/newsletter', ['email' => 'not-an-email'])
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'Въведете валиден имейл адрес.');
        $this->postJson('/api/newsletter', [])
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'Въведете имейл адрес.');
        $this->postJson('/api/newsletter', ['email' => str_repeat('a', 250).'@x.bg'])->assertStatus(422);
    }

    public function test_a_confirmed_address_gets_the_same_answer_and_no_mail(): void
    {
        NewsletterSubscriber::factory()->confirmed()->create(['email' => 'ivan@example.bg']);

        $this->postJson('/api/newsletter', ['email' => 'IVAN@example.bg'])->assertOk()->assertExactJson(['message' => self::SUCCESS]);

        Mail::assertNothingQueued();
        $this->assertSame(1, NewsletterSubscriber::count());
    }

    public function test_a_pending_address_is_resent_at_most_every_ten_minutes(): void
    {
        $this->postJson('/api/newsletter', ['email' => 'ivan@example.bg'])->assertOk();
        $this->postJson('/api/newsletter', ['email' => 'ivan@example.bg'])->assertOk();
        Mail::assertQueuedCount(1);

        $this->travel(11)->minutes();
        $this->postJson('/api/newsletter', ['email' => 'ivan@example.bg'])->assertOk();
        Mail::assertQueuedCount(2);
        $this->assertSame(1, NewsletterSubscriber::count());
    }

    public function test_an_unsubscribed_address_goes_back_to_pending_and_gets_a_mail(): void
    {
        NewsletterSubscriber::factory()->unsubscribed()->create(['email' => 'ivan@example.bg']);

        $this->postJson('/api/newsletter', ['email' => 'ivan@example.bg'])->assertOk();

        $subscriber = NewsletterSubscriber::sole();
        $this->assertSame(NewsletterStatus::Pending, $subscriber->status);
        $this->assertNull($subscriber->unsubscribed_at);
        Mail::assertQueuedCount(1);
    }

    public function test_confirm_sets_the_state_and_redirects(): void
    {
        $subscriber = NewsletterSubscriber::factory()->create();

        $this->get('/api/newsletter/confirm/'.$subscriber->token)
            ->assertRedirect('https://shop.test/abonament?status=confirmed');

        $subscriber->refresh();
        $this->assertSame(NewsletterStatus::Confirmed, $subscriber->status);
        $this->assertNotNull($subscriber->confirmed_at);

        // clicking again keeps it confirmed
        $this->get('/api/newsletter/confirm/'.$subscriber->token)->assertRedirect('https://shop.test/abonament?status=confirmed');
    }

    public function test_unsubscribe_sets_the_state_and_the_token_keeps_working(): void
    {
        $subscriber = NewsletterSubscriber::factory()->confirmed()->create();

        $this->get('/api/newsletter/unsubscribe/'.$subscriber->token)->assertRedirect('https://shop.test/abonament?status=unsubscribed');
        $this->assertSame(NewsletterStatus::Unsubscribed, $subscriber->fresh()->status);
        $this->assertNotNull($subscriber->fresh()->unsubscribed_at);

        $this->get('/api/newsletter/unsubscribe/'.$subscriber->token)->assertRedirect('https://shop.test/abonament?status=unsubscribed');
    }

    public function test_an_unknown_token_redirects_to_invalid(): void
    {
        $this->get('/api/newsletter/confirm/'.str_repeat('z', 40))->assertRedirect('https://shop.test/abonament?status=invalid');
        $this->get('/api/newsletter/unsubscribe/short')->assertRedirect('https://shop.test/abonament?status=invalid');
    }

    public function test_the_sixth_request_in_a_minute_returns_429(): void
    {
        RateLimiter::clear('public-forms');
        for ($i = 1; $i <= 5; $i++) {
            $this->postJson('/api/newsletter', ['email' => "u{$i}@example.bg"])->assertOk();
        }

        $this->postJson('/api/newsletter', ['email' => 'u6@example.bg'])
            ->assertStatus(429)
            ->assertJsonPath('message', 'Твърде много опити. Опитайте отново по-късно.');
    }

    public function test_the_daily_limit_is_thirty_per_ip(): void
    {
        for ($i = 1; $i <= 30; $i++) {
            $this->travelTo(now()->startOfDay()->addMinutes($i * 2)); // never more than 5 in a minute
            $this->postJson('/api/newsletter', ['email' => "d{$i}@example.bg"])->assertOk();
        }

        $this->travelTo(now()->startOfDay()->addMinutes(100));
        $this->postJson('/api/newsletter', ['email' => 'd31@example.bg'])->assertStatus(429);
    }
}
