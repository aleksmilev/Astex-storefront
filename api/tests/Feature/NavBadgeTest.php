<?php

namespace Tests\Feature;

use App\Filament\Resources\OrderResource;
use App\Filament\Support\NavBadge;
use Tests\TestCase;

class NavBadgeTest extends TestCase
{
    private int $calls = 0;

    private int $value = 0;

    protected function setUp(): void
    {
        parent::setUp();

        NavBadge::register('test.key', function () {
            $this->calls++;

            return $this->value;
        });
        NavBadge::forget('test.key');
    }

    public function test_zero_and_unregistered_keys_show_no_badge(): void
    {
        $this->assertNull(NavBadge::count('test.key'));
        $this->assertNull(NavBadge::count('nobody.registered'));
    }

    public function test_the_count_is_cached_for_30_seconds(): void
    {
        $this->value = 3;
        $this->assertSame(3, NavBadge::count('test.key'));

        $this->value = 5;
        $this->assertSame(3, NavBadge::count('test.key'));
        $this->assertSame(1, $this->calls);

        $this->travel(31)->seconds();
        $this->assertSame(5, NavBadge::count('test.key'));
    }

    public function test_forget_refreshes_immediately(): void
    {
        $this->value = 2;
        $this->assertSame(2, NavBadge::count('test.key'));

        $this->value = 0;
        NavBadge::forget('test.key');

        $this->assertNull(NavBadge::count('test.key'));
    }

    public function test_pages_show_the_badge_with_warning_colour_and_tooltip(): void
    {
        NavBadge::register('orders.placed', fn () => 4);
        NavBadge::forget('orders.placed');

        $this->assertSame('4', OrderResource::getNavigationBadge());
        $this->assertSame('warning', OrderResource::getNavigationBadgeColor());
        $this->assertSame('4 нови', OrderResource::getNavigationBadgeTooltip());

        NavBadge::register('orders.placed', fn () => 0);
        NavBadge::forget('orders.placed');
        $this->assertNull(OrderResource::getNavigationBadge());
    }

    public function test_a_zero_count_shows_no_badge_on_the_orders_entry(): void
    {
        $this->assertNull(OrderResource::getNavigationBadge());
    }
}
