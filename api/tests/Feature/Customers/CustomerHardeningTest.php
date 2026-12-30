<?php

namespace Tests\Feature\Customers;

use App\Models\Customer;
use Database\Seeders\CustomerSeeder;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CustomerHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->withHeaders(['Origin' => 'http://localhost:4200', 'Accept' => 'application/json']);
    }

    public function test_personal_account_responses_are_never_cached(): void
    {
        $customer = Customer::factory()->create();

        $this->getJson('/api/me')->assertHeader('Cache-Control', 'no-store, private');
        $this->postJson('/api/auth/login', ['email' => $customer->email, 'password' => 'wrong-password'])
            ->assertStatus(422)->assertHeader('Cache-Control', 'no-store, private');
        $this->postJson('/api/auth/forgot-password', ['email' => 'nobody@example.com'])
            ->assertOk()->assertHeader('Cache-Control', 'no-store, private');
        $this->putJson('/api/me', [])->assertStatus(401)->assertHeader('Cache-Control', 'no-store, private');
        $this->actingAs($customer, 'customer')->getJson('/api/me')
            ->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_public_catalog_responses_keep_their_own_caching(): void
    {
        $this->assertStringNotContainsString('no-store', (string) $this->getJson('/api/shop-config')->headers->get('Cache-Control'));
        $this->assertStringContainsString('public', (string) $this->getJson('/api/content')->headers->get('Cache-Control'));
    }

    public function test_the_demo_customer_is_seeded_in_local_only(): void
    {
        $this->app['env'] = 'production';
        $this->seed(CustomerSeeder::class);
        $this->assertSame(0, Customer::count());

        $this->app['env'] = 'local';
        $this->seed(CustomerSeeder::class);
        $this->seed(CustomerSeeder::class);

        $demo = Customer::query()->where('email', CustomerSeeder::DEV_EMAIL)->get();
        $this->assertCount(1, $demo);
        $this->assertNotNull($demo->first()->email_verified_at);
        $this->assertTrue(Hash::check(CustomerSeeder::DEV_PASSWORD, $demo->first()->password));
    }

    public function test_expired_reset_tokens_are_pruned_daily(): void
    {
        $events = collect(app(Schedule::class)->events())
            ->filter(fn ($e) => str_contains($e->command ?? '', 'auth:clear-resets customers'));

        $this->assertCount(1, $events);

        DB::table('password_reset_tokens')->insert([
            ['email' => 'old@example.com', 'token' => 'x', 'created_at' => now()->subHours(3)],
            ['email' => 'new@example.com', 'token' => 'y', 'created_at' => now()],
        ]);
        $this->artisan('auth:clear-resets', ['name' => 'customers'])->assertSuccessful();
        $this->assertSame(['new@example.com'], DB::table('password_reset_tokens')->pluck('email')->all());
    }
}
