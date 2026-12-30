<?php

namespace Tests\Feature\Ops;

use App\Models\Admin;
use App\Models\Customer;
use App\Models\InfoPage;
use App\Models\Inquiry;
use App\Models\Order;
use App\Models\Pack;
use App\Models\Product;
use Database\Seeders\ProductionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\TestCase;

class ProductionSeederTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        config(['admin.seed' => ['email' => 'owner@example.test', 'name' => 'Owner', 'password' => 'a-long-password-1']]);
    }

    public function test_it_loads_the_starting_data_and_never_customer_data(): void
    {
        $this->seed(ProductionSeeder::class);

        $this->assertSame(34, Product::query()->count());
        $this->assertSame(3, Pack::query()->count());
        $this->assertSame(12, InfoPage::query()->count());
        $this->assertDatabaseHas('admins', ['email' => 'owner@example.test']);
        $this->assertSame(1, Admin::query()->count());
        $this->assertSame(0, Customer::query()->count());
        $this->assertSame(0, Order::query()->count());
        $this->assertSame(0, Inquiry::query()->count());
    }

    public function test_it_refuses_when_products_exist_and_changes_nothing(): void
    {
        $this->seed(ProductionSeeder::class);
        Product::query()->first()->update(['name' => 'Редактирано от магазина']);

        try {
            $this->seed(ProductionSeeder::class);
            $this->fail('A second run must be refused.');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('празна база', $e->getMessage());
        }

        $this->assertSame(34, Product::query()->count());
        $this->assertDatabaseHas('products', ['name' => 'Редактирано от магазина']);
    }

    public function test_it_needs_the_admin_settings_and_writes_nothing_without_them(): void
    {
        config(['admin.seed' => ['email' => '', 'name' => '', 'password' => '']]);

        $this->expectException(RuntimeException::class);
        try {
            $this->seed(ProductionSeeder::class);
        } finally {
            $this->assertSame(0, Product::query()->count());
        }
    }
}
