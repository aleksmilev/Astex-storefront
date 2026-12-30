<?php

namespace Tests\Feature\Customers;

use App\Http\Middleware\EnsureCustomerPasswordUnchanged;
use App\Models\Customer;
use App\Notifications\Customer\VerifyEmailNotification;
use Database\Factories\CustomerFactory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class CustomerProfileApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withHeaders(['Origin' => 'http://localhost:4200', 'Accept' => 'application/json']);
    }

    /** @return array<string, string> */
    private function profile(Customer $customer, array $override = []): array
    {
        return [
            'name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+359 888 123 456',
            'city' => 'София',
            'address' => 'бул. Витоша 1',
            'company' => 'Тест ЕООД',
            'eik' => '123456789',
            ...$override,
        ];
    }

    public function test_it_needs_a_login(): void
    {
        $this->putJson('/api/me', [])->assertUnauthorized();
        $this->putJson('/api/me/password', [])->assertUnauthorized();
    }

    public function test_update_saves_the_profile_and_returns_it(): void
    {
        Notification::fake();
        $customer = Customer::factory()->create();

        $this->actingAs($customer, 'customer')
            ->putJson('/api/me', $this->profile($customer, ['name' => '  Мария Иванова ']))
            ->assertOk()
            ->assertJsonPath('data.name', 'Мария Иванова')
            ->assertJsonPath('data.first_name', 'Мария')
            ->assertJsonPath('data.city', 'София')
            ->assertJsonPath('data.eik', '123456789')
            ->assertJsonPath('meta.email_changed', false);

        $this->assertSame('Тест ЕООД', $customer->fresh()->company);
        $this->assertNotNull($customer->fresh()->email_verified_at);
        Notification::assertNothingSent();
    }

    /** @return array<string, array{string, bool}> */
    public static function eikCases(): array
    {
        return [
            '9 digits' => ['123456789', true],
            '13 digits' => ['1234567890123', true],
            'spaces are stripped' => ['123 456 789', true],
            '10 digits' => ['1234567890', false],
            'letters' => ['12345678a', false],
            '8 digits' => ['12345678', false],
        ];
    }

    #[DataProvider('eikCases')]
    public function test_eik_rule(string $eik, bool $valid): void
    {
        $customer = Customer::factory()->create();
        $response = $this->actingAs($customer, 'customer')->putJson('/api/me', $this->profile($customer, ['eik' => $eik]));

        if ($valid) {
            $response->assertOk()->assertJsonPath('data.eik', preg_replace('/\s+/', '', $eik));
        } else {
            $response->assertStatus(422)->assertJsonPath('errors.eik.0', 'ЕИК трябва да съдържа 9 или 13 цифри.');
        }
    }

    public function test_phone_rule_and_empty_values_become_null(): void
    {
        $customer = Customer::factory()->withCompany()->create();
        $this->actingAs($customer, 'customer');

        $this->putJson('/api/me', $this->profile($customer, ['phone' => 'abc']))
            ->assertStatus(422)->assertJsonPath('errors.phone.0', 'Въведете валиден телефон.');

        $this->putJson('/api/me', $this->profile($customer, ['phone' => '', 'city' => '  ', 'address' => '', 'company' => '', 'eik' => '']))
            ->assertOk()
            ->assertJsonPath('data.phone', null)
            ->assertJsonPath('data.eik', null);

        $fresh = $customer->fresh();
        $this->assertNull($fresh->city);
        $this->assertNull($fresh->company);
    }

    public function test_name_and_email_are_required(): void
    {
        $customer = Customer::factory()->create();

        $this->actingAs($customer, 'customer')
            ->putJson('/api/me', $this->profile($customer, ['name' => '', 'email' => '']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email']);
    }

    public function test_changing_the_email_clears_verification_and_sends_a_link(): void
    {
        Notification::fake();
        $customer = Customer::factory()->create();

        $this->actingAs($customer, 'customer')
            ->putJson('/api/me', $this->profile($customer, ['email' => ' New.Address@Example.BG ']))
            ->assertOk()
            ->assertJsonPath('data.email', 'new.address@example.bg')
            ->assertJsonPath('data.email_verified', false)
            ->assertJsonPath('meta.email_changed', true);

        $this->assertNull($customer->fresh()->email_verified_at);
        Notification::assertSentTo($customer, VerifyEmailNotification::class);
    }

    public function test_the_email_must_be_unique_but_may_stay_the_same_with_other_case(): void
    {
        Customer::factory()->create(['email' => 'taken@example.bg']);
        $customer = Customer::factory()->create(['email' => 'mine@example.bg']);
        $this->actingAs($customer, 'customer');

        $this->putJson('/api/me', $this->profile($customer, ['email' => 'TAKEN@example.bg']))
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'Вече има профил с този имейл. Влезте или възстановете паролата си.');

        Notification::fake();
        $this->putJson('/api/me', $this->profile($customer, ['email' => 'MINE@example.bg']))
            ->assertOk()->assertJsonPath('meta.email_changed', false);
        Notification::assertNothingSent();
    }

    public function test_mass_assignment_cannot_touch_verification_or_password(): void
    {
        $customer = Customer::factory()->unverified()->create();

        $this->actingAs($customer, 'customer')
            ->putJson('/api/me', $this->profile($customer, ['email_verified_at' => now()->toIso8601String(), 'password' => 'hacked-password']))
            ->assertOk();

        $this->assertNull($customer->fresh()->email_verified_at);
        $this->assertTrue(Hash::check(CustomerFactory::PASSWORD, $customer->fresh()->password));
    }

    /** @return array<string, string> */
    private function passwords(array $override = []): array
    {
        return [
            'current_password' => CustomerFactory::PASSWORD,
            'password' => 'nova-parola-77',
            'password_confirmation' => 'nova-parola-77',
            ...$override,
        ];
    }

    public function test_password_change_errors(): void
    {
        $customer = Customer::factory()->create(['email' => 'ivan@example.bg']);
        $this->actingAs($customer, 'customer');

        $this->putJson('/api/me/password', $this->passwords(['current_password' => 'wrong-one']))
            ->assertStatus(422)->assertJsonPath('errors.current_password.0', 'Текущата парола е грешна.');
        $this->putJson('/api/me/password', $this->passwords(['password_confirmation' => 'different-77']))
            ->assertStatus(422)->assertJsonPath('errors.password_confirmation.0', 'Паролите не съвпадат.');
        $this->putJson('/api/me/password', $this->passwords(['password' => 'kusa', 'password_confirmation' => 'kusa']))
            ->assertStatus(422)->assertJsonPath('errors.password.0', 'Паролата трябва да е поне 8 знака.');
        $this->putJson('/api/me/password', $this->passwords(['password' => 'IVAN@example.bg', 'password_confirmation' => 'IVAN@example.bg']))
            ->assertStatus(422)->assertJsonPath('errors.password.0', 'Паролата не може да съвпада с имейла.');
        $this->putJson('/api/me/password', [])->assertStatus(422)->assertJsonValidationErrors(['current_password', 'password']);

        $this->assertTrue(Hash::check(CustomerFactory::PASSWORD, $customer->fresh()->password));
    }

    public function test_password_change_succeeds_and_ends_other_sessions(): void
    {
        $customer = Customer::factory()->create(['remember_token' => 'old-remember']);
        $oldHash = $customer->password;

        $response = $this->actingAs($customer, 'customer')->putJson('/api/me/password', $this->passwords());

        $response->assertNoContent();
        $customer->refresh();
        $this->assertTrue(Hash::check('nova-parola-77', $customer->password));
        $this->assertNotNull($customer->password_changed_at);
        $this->assertNotSame('old-remember', $customer->remember_token);
        $this->assertNotNull($response->getCookie(Auth::guard('customer')->getRecallerName(), false));

        // This session carries the new fingerprint and stays signed in.
        $this->assertNotNull(session(EnsureCustomerPasswordUnchanged::SESSION_KEY));
        $this->getJson('/api/me')->assertJsonPath('data.id', $customer->id);

        // A second device still holding the fingerprint of the old password is signed out on its next request.
        $stale = hash_hmac('sha256', $oldHash, (string) config('app.key'));
        $this->actingAs($customer, 'customer')
            ->withSession([EnsureCustomerPasswordUnchanged::SESSION_KEY => $stale])
            ->getJson('/api/me')
            ->assertJsonPath('data', null);
    }
}
