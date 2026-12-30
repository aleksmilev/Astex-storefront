<?php

namespace Tests\Feature\Baskets;

use App\Models\Basket;
use App\Models\BasketItem;
use App\Models\Customer;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PruneBasketsTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_deletes_only_idle_guest_baskets(): void
    {
        $old = Basket::factory()->idleFor(91)->create();
        $item = BasketItem::factory()->create(['basket_id' => $old->id]);
        $recent = Basket::factory()->idleFor(89)->create();
        $oldCustomer = Basket::factory()->forCustomer(Customer::factory()->create()->id)->idleFor(400)->create();

        $this->artisan('baskets:prune')->assertSuccessful();

        $this->assertModelMissing($old);
        $this->assertModelMissing($item);
        $this->assertModelExists($recent);
        $this->assertModelExists($oldCustomer);
    }

    public function test_the_threshold_comes_from_config(): void
    {
        config(['shop.basket_prune_days' => 10]);
        $basket = Basket::factory()->idleFor(11)->create();

        $this->artisan('baskets:prune')->assertSuccessful();

        $this->assertModelMissing($basket);
    }

    public function test_it_is_scheduled_daily_at_0330_sofia(): void
    {
        $event = collect(app(Schedule::class)->events())->first(fn ($e) => str_contains($e->command, 'baskets:prune'));

        $this->assertNotNull($event);
        $this->assertSame('30 3 * * *', $event->expression);
        $this->assertSame('Europe/Sofia', (string) $event->timezone);
    }
}
