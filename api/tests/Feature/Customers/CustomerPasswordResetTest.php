<?php

namespace Tests\Feature\Customers;

use App\Http\Middleware\EnsureCustomerPasswordUnchanged;
use App\Models\Customer;
use App\Notifications\Customer\ResetPasswordNotification;
use App\Notifications\Customer\VerifyEmailNotification;
use Database\Factories\CustomerFactory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class CustomerPasswordResetTest extends TestCase
{
    use RefreshDatabase;

    private const SENT = 'Ако има профил с този имейл, изпратихме инструкции за нова парола. Проверете пощата си.';

    protected function setUp(): void
    {
        parent::setUp();

        $this->withHeaders(['Origin' => 'http://localhost:4200', 'Accept' => 'application/json']);
    }

    public function test_forgot_gives_the_same_answer_for_known_and_unknown_emails_and_mails_only_the_known_one(): void
    {
        Notification::fake();
        $customer = Customer::factory()->create(['email' => 'ivan@example.bg']);

        $known = $this->postJson('/api/auth/forgot-password', ['email' => ' IVAN@example.bg ']);
        $unknown = $this->postJson('/api/auth/forgot-password', ['email' => 'nobody@example.bg']);

        $known->assertOk()->assertExactJson(['message' => self::SENT]);
        $unknown->assertOk()->assertExactJson(['message' => self::SENT]);
        Notification::assertSentTo($customer, ResetPasswordNotification::class);
        Notification::assertCount(1);
    }

    public function test_forgot_rejects_a_malformed_email(): void
    {
        $this->postJson('/api/auth/forgot-password', ['email' => 'not-an-email'])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_forgot_limits_are_silent(): void
    {
        Notification::fake();
        Customer::factory()->create(['email' => 'ivan@example.bg']);

        // 3 per email per 15 minutes: the fourth looks like success but sends nothing more.
        for ($i = 0; $i < 6; $i++) {
            $this->postJson('/api/auth/forgot-password', ['email' => 'ivan@example.bg'])->assertOk()->assertExactJson(['message' => self::SENT]);
        }

        // The broker's own 60 s throttle also applies, so at most one mail went out.
        Notification::assertSentToTimes(Customer::query()->firstOrFail(), ResetPasswordNotification::class, 1);
    }

    public function test_the_ip_limit_is_silent_too(): void
    {
        Notification::fake();

        for ($i = 0; $i < 12; $i++) {
            Customer::factory()->create(['email' => "c{$i}@example.bg"]);
            $this->postJson('/api/auth/forgot-password', ['email' => "c{$i}@example.bg"])->assertOk()->assertExactJson(['message' => self::SENT]);
        }

        Notification::assertCount(10);
    }

    public function test_the_reset_mail_has_the_subject_and_a_frontend_link(): void
    {
        $customer = Customer::factory()->create(['email' => 'ivan+test@example.bg']);
        $mail = (new ResetPasswordNotification('tok123'))->toMail($customer);

        $this->assertSame('Нова парола за Astex', $mail->subject);
        $url = (new ResetPasswordNotification('tok123'))->resetUrl($customer);
        $this->assertSame('http://localhost:4200/nova-parola?token=tok123&email=ivan%2Btest%40example.bg', $url);
        $html = (string) $mail->render();
        $this->assertStringContainsString('Задай нова парола', $html);
        $this->assertStringContainsString('Връзката е валидна 60 минути.', $html);
        $this->assertStringContainsString('Ако не сте поискали нова парола, игнорирайте този имейл.', $html);
    }

    public function test_a_valid_token_changes_the_password_signs_in_and_ends_other_sessions(): void
    {
        $customer = Customer::factory()->create(['email' => 'ivan@example.bg', 'remember_token' => 'old-remember']);
        $token = Password::broker('customers')->createToken($customer);

        $this->postJson('/api/auth/reset-password', [
            'token' => $token,
            'email' => 'IVAN@example.bg',
            'password' => 'nova-parola-77',
            'password_confirmation' => 'nova-parola-77',
        ])->assertOk()->assertJsonPath('data.id', $customer->id);

        $customer->refresh();
        $this->assertTrue(Hash::check('nova-parola-77', $customer->password));
        $this->assertNotNull($customer->password_changed_at);
        $this->assertNotSame('old-remember', $customer->remember_token);
        $this->assertTrue(Auth::guard('customer')->check());

        // A session stamped with the old password's fingerprint is dropped.
        Auth::guard('customer')->logout();
        $this->actingAs($customer, 'customer')
            ->withSession([EnsureCustomerPasswordUnchanged::SESSION_KEY => 'fingerprint-of-the-old-password'])
            ->getJson('/api/me')
            ->assertJsonPath('data', null);
    }

    public function test_the_token_works_once(): void
    {
        $customer = Customer::factory()->create();
        $token = Password::broker('customers')->createToken($customer);
        $payload = ['token' => $token, 'email' => $customer->email, 'password' => 'nova-parola-77', 'password_confirmation' => 'nova-parola-77'];

        $this->postJson('/api/auth/reset-password', $payload)->assertOk();
        $this->postJson('/api/auth/reset-password', $payload)->assertStatus(422);
    }

    public function test_an_invalid_token_or_unknown_email_gives_the_link_message(): void
    {
        $customer = Customer::factory()->create();
        $payload = ['token' => 'wrong', 'email' => $customer->email, 'password' => 'nova-parola-77', 'password_confirmation' => 'nova-parola-77'];

        $this->postJson('/api/auth/reset-password', $payload)
            ->assertStatus(422)
            ->assertJsonPath('errors.token.0', 'Връзката е невалидна или е изтекла. Поискайте нова.');
        $this->postJson('/api/auth/reset-password', [...$payload, 'email' => 'nobody@example.bg'])
            ->assertStatus(422)
            ->assertJsonPath('errors.token.0', 'Връзката е невалидна или е изтекла. Поискайте нова.');

        $this->assertTrue(Hash::check(CustomerFactory::PASSWORD, $customer->fresh()->password));
        $this->assertFalse(Auth::guard('customer')->check());
    }

    public function test_the_new_password_follows_the_password_rules(): void
    {
        $customer = Customer::factory()->create(['email' => 'ivan@example.bg']);
        $token = Password::broker('customers')->createToken($customer);
        $base = ['token' => $token, 'email' => 'ivan@example.bg'];

        $this->postJson('/api/auth/reset-password', [...$base, 'password' => 'kusa', 'password_confirmation' => 'kusa'])
            ->assertStatus(422)->assertJsonPath('errors.password.0', 'Паролата трябва да е поне 8 знака.');
        $this->postJson('/api/auth/reset-password', [...$base, 'password' => 'ivan@example.bg', 'password_confirmation' => 'ivan@example.bg'])
            ->assertStatus(422)->assertJsonPath('errors.password.0', 'Паролата не може да съвпада с имейла.');
        $this->postJson('/api/auth/reset-password', [...$base, 'password' => 'nova-parola-77', 'password_confirmation' => 'druga-parola-77'])
            ->assertStatus(422)->assertJsonPath('errors.password_confirmation.0', 'Паролите не съвпадат.');
    }

    public function test_a_valid_signed_link_verifies_the_email_and_redirects(): void
    {
        $customer = Customer::factory()->unverified()->create();
        $url = (new VerifyEmailNotification)->verificationUrl($customer);

        $this->assertStringStartsWith('http://localhost:4200/api/auth/verify-email/', $url);
        $this->get(substr($url, strlen('http://localhost:4200')))->assertRedirect('http://localhost:4200/profil?verified=1');
        $this->assertNotNull($customer->fresh()->email_verified_at);
    }

    public function test_a_tampered_expired_or_foreign_link_redirects_to_verified_0(): void
    {
        $customer = Customer::factory()->unverified()->create();
        $other = Customer::factory()->unverified()->create();
        $path = substr((new VerifyEmailNotification)->verificationUrl($customer), strlen('http://localhost:4200'));

        $this->get($path.'x')->assertRedirect('http://localhost:4200/profil?verified=0');

        $wrongHash = URL::temporarySignedRoute('api.auth.verify-email', now()->addHour(), ['id' => $customer->id, 'hash' => sha1('other@example.bg')], absolute: false);
        $this->get($wrongHash)->assertRedirect('http://localhost:4200/profil?verified=0');

        $expired = URL::temporarySignedRoute('api.auth.verify-email', now()->subMinute(), ['id' => $other->id, 'hash' => sha1($other->email)], absolute: false);
        $this->get($expired)->assertRedirect('http://localhost:4200/profil?verified=0');

        $this->assertNull($customer->fresh()->email_verified_at);
        $this->assertNull($other->fresh()->email_verified_at);
    }

    public function test_the_verification_mail_has_the_subject_and_a_frontend_host(): void
    {
        $customer = Customer::factory()->unverified()->create();
        $mail = (new VerifyEmailNotification)->toMail($customer);

        $this->assertSame('Потвърдете имейла си в Astex', $mail->subject);
        $this->assertSame('localhost', parse_url((new VerifyEmailNotification)->verificationUrl($customer), PHP_URL_HOST));
        $this->assertStringContainsString('Потвърди имейла', (string) $mail->render());
    }

    public function test_resend_needs_a_login_is_a_no_op_when_verified_and_is_throttled(): void
    {
        Notification::fake();
        $this->postJson('/api/auth/email/verification-notification')->assertUnauthorized();

        $verified = Customer::factory()->create();
        $this->actingAs($verified, 'customer')->postJson('/api/auth/email/verification-notification')->assertNoContent();
        Notification::assertNothingSent();

        $unverified = Customer::factory()->unverified()->create();
        $this->actingAs($unverified, 'customer')->postJson('/api/auth/email/verification-notification')->assertNoContent();
        Notification::assertSentTo($unverified, VerifyEmailNotification::class);

        $this->postJson('/api/auth/email/verification-notification')->assertStatus(429);
        Notification::assertSentToTimes($unverified, VerifyEmailNotification::class, 1);
    }
}
