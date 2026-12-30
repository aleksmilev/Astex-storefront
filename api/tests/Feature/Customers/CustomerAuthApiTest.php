<?php

namespace Tests\Feature\Customers;

use App\Models\Admin;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Customer;
use App\Models\Product;
use App\Notifications\Customer\VerifyEmailNotification;
use App\Services\Baskets\BasketOwner;
use App\Services\Customers\CustomerSessions;
use Database\Factories\CustomerFactory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Tests\Support\SeedsDemoCatalog;
use Tests\TestCase;

class CustomerAuthApiTest extends TestCase
{
    use SeedsDemoCatalog;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withHeaders(['Origin' => 'http://localhost:4200', 'Accept' => 'application/json']);
    }

    /** @return array<string, string> */
    private function registration(array $override = []): array
    {
        return [
            'name' => 'Иван Петров',
            'email' => 'Ivan@Example.BG',
            'password' => 'tajna-parola-1',
            'password_confirmation' => 'tajna-parola-1',
            ...$override,
        ];
    }

    public function test_register_creates_a_signed_in_customer_and_queues_the_verification_mail(): void
    {
        Notification::fake();

        $response = $this->postJson('/api/auth/register', $this->registration());

        $response->assertCreated()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.email', 'ivan@example.bg')
            ->assertJsonPath('data.first_name', 'Иван')
            ->assertJsonPath('data.initials', 'ИП')
            ->assertJsonPath('data.email_verified', false)
            ->assertJsonMissingPath('data.password');

        $customer = Customer::query()->firstOrFail();
        $this->assertTrue(Auth::guard('customer')->check());
        $this->assertSame($customer->id, Auth::guard('customer')->id());
        $this->assertNotNull($customer->last_login_at);
        Notification::assertSentTo($customer, VerifyEmailNotification::class);
        $this->assertNotNull($response->getCookie(Auth::guard('customer')->getRecallerName()));
    }

    public function test_register_validation_messages(): void
    {
        $this->postJson('/api/auth/register', $this->registration(['password_confirmation' => 'druga-parola-1']))
            ->assertStatus(422)
            ->assertJsonPath('errors.password_confirmation.0', 'Паролите не съвпадат.');

        $this->postJson('/api/auth/register', $this->registration(['password' => 'kusa', 'password_confirmation' => 'kusa']))
            ->assertStatus(422)
            ->assertJsonPath('errors.password.0', 'Паролата трябва да е поне 8 знака.');

        $this->postJson('/api/auth/register', $this->registration(['email' => 'same@example.bg', 'password' => 'SAME@example.bg', 'password_confirmation' => 'SAME@example.bg']))
            ->assertStatus(422)
            ->assertJsonPath('errors.password.0', 'Паролата не може да съвпада с имейла.');

        $this->postJson('/api/auth/register', $this->registration(['email' => 'not-an-email']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $this->postJson('/api/auth/register', [])->assertStatus(422)->assertJsonValidationErrors(['name', 'email', 'password']);

        $this->assertSame(0, Customer::query()->count());
    }

    public function test_a_duplicate_email_is_rejected_case_insensitively(): void
    {
        Customer::factory()->create(['email' => 'ivan@example.bg']);

        $this->postJson('/api/auth/register', $this->registration(['email' => '  IVAN@example.bg ']))
            ->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'Вече има профил с този имейл. Влезте или възстановете паролата си.');
    }

    public function test_login_signs_in_and_sets_the_remember_cookie(): void
    {
        $customer = Customer::factory()->create(['email' => 'ivan@example.bg']);

        $response = $this->postJson('/api/auth/login', ['email' => ' IVAN@example.bg', 'password' => CustomerFactory::PASSWORD]);

        $response->assertOk()->assertJsonPath('data.id', $customer->id);
        $this->assertTrue(Auth::guard('customer')->check());
        $recaller = $response->getCookie(Auth::guard('customer')->getRecallerName());
        $this->assertNotNull($recaller);
        // 30 days (config/auth.php guards.customer.remember), not Laravel's five years.
        $this->assertEqualsWithDelta(now()->addDays(30)->timestamp, $recaller->getExpiresTime(), 120);
        $this->assertNotNull($customer->fresh()->last_login_at);
    }

    public function test_wrong_password_and_unknown_email_give_the_same_generic_message(): void
    {
        Customer::factory()->create(['email' => 'ivan@example.bg']);

        foreach ([['ivan@example.bg', 'greshna-parola'], ['nobody@example.bg', 'greshna-parola']] as [$email, $password]) {
            $this->postJson('/api/auth/login', ['email' => $email, 'password' => $password])
                ->assertStatus(422)
                ->assertJsonPath('message', 'Невалиден имейл или парола.')
                ->assertJsonPath('errors.email.0', 'Невалиден имейл или парола.');
        }

        $this->assertFalse(Auth::guard('customer')->check());
    }

    public function test_the_sixth_failed_attempt_is_throttled_and_a_success_clears_the_counter(): void
    {
        $customer = Customer::factory()->create(['email' => 'ivan@example.bg']);
        $bad = ['email' => 'ivan@example.bg', 'password' => 'greshna-parola'];

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/login', $bad)->assertStatus(422);
        }

        $this->postJson('/api/auth/login', $bad)
            ->assertStatus(429)
            ->assertJsonPath('message', 'Твърде много неуспешни опити. Опитайте отново след 15 минути.');
        // Even the right password waits while the lock lasts.
        $this->postJson('/api/auth/login', ['email' => 'ivan@example.bg', 'password' => CustomerFactory::PASSWORD])->assertStatus(429);

        RateLimiter::clear('customer-login:ivan@example.bg|127.0.0.1');
        for ($i = 0; $i < 4; $i++) {
            $this->postJson('/api/auth/login', $bad)->assertStatus(422);
        }
        $this->postJson('/api/auth/login', ['email' => 'ivan@example.bg', 'password' => CustomerFactory::PASSWORD])->assertOk();
        // The success cleared the counter: five more failures are allowed again.
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/login', $bad)->assertStatus(422);
        }
        $this->assertNotNull($customer);
    }

    public function test_me_is_null_for_guests_and_the_profile_for_customers(): void
    {
        $this->getJson('/api/me')->assertOk()->assertExactJson(['data' => null]);

        $customer = Customer::factory()->withCompany()->create();

        $this->actingAs($customer, 'customer')
            ->getJson('/api/me')
            ->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('data.id', $customer->id)
            ->assertJsonPath('data.email_verified', true)
            ->assertJsonPath('data.eik', $customer->eik)
            ->assertJsonStructure(['data' => ['id', 'name', 'first_name', 'initials', 'email', 'email_verified', 'phone', 'city', 'address', 'company', 'eik']]);
    }

    public function test_logout_needs_a_login_and_keeps_an_admin_session(): void
    {
        $this->postJson('/api/auth/logout')->assertUnauthorized();

        $customer = Customer::factory()->create();
        $admin = Admin::factory()->create();
        $this->actingAs($customer, 'customer')->actingAs($admin, 'admin');

        $this->postJson('/api/auth/logout')->assertNoContent();

        $this->assertFalse(Auth::guard('customer')->check());
        $this->assertTrue(Auth::guard('admin')->check());
    }

    private function guestCart(string $token, int $qty): void
    {
        $basket = Basket::factory()->forGuest($token)->create(['kind' => 'cart']);
        BasketItem::factory()->create([
            'basket_id' => $basket->id,
            'product_id' => Product::query()->where('sku', 'AX-1001')->value('id'),
            'qty' => $qty,
            'choice_ids' => [],
            'config_key' => '',
        ]);
    }

    private function cartQty(Customer $customer): int
    {
        return (int) BasketItem::query()
            ->whereIn('basket_id', Basket::query()->where('customer_id', $customer->id)->where('kind', 'cart')->pluck('id'))
            ->sum('qty');
    }

    /**
     * A request that carries the guest cookie. (Through the HTTP test client the cookie of a stateful request
     * arrives decrypted twice, so the merge is tested against the sign-in service with a hand-built request.)
     */
    private function guestRequest(string $token): Request
    {
        $request = Request::create('/api/auth/login', 'POST', cookies: [config('shop.guest_cookie.name') => $token]);
        $request->setLaravelSession($this->app['session.store']);

        return $request;
    }

    public function test_sign_in_merges_the_guest_baskets_and_forgets_the_guest_cookie(): void
    {
        $customer = Customer::factory()->create();
        $token = (string) Str::uuid();
        $this->guestCart($token, 2);
        $request = $this->guestRequest($token);

        app(CustomerSessions::class)->signIn($request, $customer);

        $this->assertSame(2, $this->cartQty($customer));
        $this->assertSame(0, Basket::query()->where('owner_token', $token)->count());
        $this->assertTrue(BasketOwner::fromRequest($request)->pendingCookie()->isCleared());
        $this->assertTrue(Auth::guard('customer')->check());
    }

    public function test_the_login_response_clears_the_guest_cookie(): void
    {
        Customer::factory()->create(['email' => 'ivan@example.bg']);

        $response = $this->postJson('/api/auth/login', ['email' => 'ivan@example.bg', 'password' => CustomerFactory::PASSWORD])->assertOk();

        $cookie = $response->getCookie(config('shop.guest_cookie.name'), false);
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isCleared());
    }
}
