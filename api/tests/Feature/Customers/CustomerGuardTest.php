<?php

namespace Tests\Feature\Customers;

use App\Http\Middleware\EnsureCustomerPasswordUnchanged;
use App\Models\Admin;
use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Customer;
use App\Models\Inquiry;
use App\Models\Product;
use Database\Factories\CustomerFactory;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class CustomerGuardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // A stateful (SPA) request: the Origin header puts it behind the session middleware.
        $this->withHeaders(['Origin' => 'http://localhost:4200', 'Accept' => 'application/json']);

        Route::middleware('api')->get('/api/_probe/admin', fn () => [
            'customer' => auth('customer')->id(),
            'admin' => auth('admin')->id(),
        ]);
        Route::middleware(['api', 'auth:customer'])->get('/api/_probe/customer', fn () => [
            'customer' => auth('customer')->id(),
            'admin' => auth('admin')->id(),
        ]);
    }

    public function test_factory_creates_a_verified_customer_with_a_lowercase_email(): void
    {
        $customer = Customer::factory()->create(['email' => 'Ivan@Example.BG']);

        $this->assertSame('ivan@example.bg', $customer->fresh()->email);
        $this->assertNotNull($customer->email_verified_at);
        $this->assertTrue(password_verify(CustomerFactory::PASSWORD, $customer->password));
        $this->assertNull(Customer::factory()->unverified()->create()->email_verified_at);
        $this->assertNotNull(Customer::factory()->withCompany()->create()->eik);
    }

    public function test_emails_are_unique_case_insensitively(): void
    {
        Customer::factory()->create(['email' => 'a@example.bg']);

        $this->expectException(QueryException::class);
        DB::table('customers')->insert(['name' => 'Б', 'email' => 'A@EXAMPLE.BG', 'password' => 'x']);
    }

    public function test_the_customer_guard_resolves_the_logged_in_customer(): void
    {
        $customer = Customer::factory()->create();

        $this->actingAs($customer, 'customer')
            ->getJson('/api/_probe/customer')
            ->assertOk()
            ->assertJson(['customer' => $customer->id, 'admin' => null]);
    }

    public function test_a_guest_gets_401_on_a_customer_route(): void
    {
        $this->getJson('/api/_probe/customer')->assertUnauthorized()->assertJson(['message' => 'Необходим е вход.']);
    }

    public function test_one_session_can_hold_a_customer_and_an_admin(): void
    {
        $customer = Customer::factory()->create();
        $admin = Admin::factory()->create();

        $this->actingAs($customer, 'customer')->actingAs($admin, 'admin')
            ->getJson('/api/_probe/customer')
            ->assertOk()
            ->assertJson(['customer' => $customer->id, 'admin' => $admin->id]);
    }

    public function test_an_admin_alone_is_not_a_customer(): void
    {
        $this->actingAs(Admin::factory()->create(), 'admin')->getJson('/api/_probe/customer')->assertUnauthorized();
    }

    public function test_a_session_with_a_stale_password_fingerprint_loses_the_customer_login(): void
    {
        $customer = Customer::factory()->create();

        $this->actingAs($customer, 'customer')
            ->withSession([EnsureCustomerPasswordUnchanged::SESSION_KEY => 'fingerprint-of-an-older-password'])
            ->getJson('/api/_probe/customer')
            ->assertUnauthorized();
    }

    public function test_a_stale_customer_login_does_not_end_an_admin_login_in_the_same_session(): void
    {
        $customer = Customer::factory()->create();
        $admin = Admin::factory()->create();

        $this->actingAs($customer, 'customer')->actingAs($admin, 'admin')
            ->withSession([EnsureCustomerPasswordUnchanged::SESSION_KEY => 'old'])
            ->getJson('/api/_probe/admin')
            ->assertOk()
            ->assertJson(['customer' => null, 'admin' => $admin->id]);
    }

    public function test_a_matching_fingerprint_keeps_the_login(): void
    {
        $customer = Customer::factory()->create();

        $this->actingAs($customer, 'customer')
            ->getJson('/api/_probe/customer')
            ->assertOk();

        // The first request stamped the session; a changed password now invalidates it.
        $this->assertNotNull(session(EnsureCustomerPasswordUnchanged::SESSION_KEY));
    }

    public function test_a_stale_session_reads_the_baskets_as_a_guest(): void
    {
        $customer = Customer::factory()->create();
        $product = Product::factory()->create();
        $basket = Basket::factory()->forCustomer($customer->id)->create(['kind' => 'favorites']);
        BasketItem::factory()->create(['basket_id' => $basket->id, 'product_id' => $product->id]);

        $this->actingAs($customer, 'customer')->getJson('/api/baskets')->assertOk()->assertJsonPath('favorites.count', 1);

        // The same login with an outdated fingerprint sees the empty guest baskets instead.
        $this->actingAs($customer, 'customer')
            ->withSession([EnsureCustomerPasswordUnchanged::SESSION_KEY => 'old'])
            ->getJson('/api/baskets')
            ->assertOk()
            ->assertJsonPath('favorites.count', 0);
    }

    public function test_deleting_a_customer_removes_baskets_and_keeps_inquiries(): void
    {
        $customer = Customer::factory()->create();
        $basket = Basket::query()->create(['customer_id' => $customer->id, 'kind' => 'cart']);
        $inquiry = Inquiry::factory()->create(['customer_id' => $customer->id]);

        $customer->delete();

        $this->assertNull(Basket::query()->find($basket->id));
        $this->assertNull($inquiry->fresh()->customer_id);
    }
}
