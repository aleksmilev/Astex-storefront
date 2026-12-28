<?php

namespace Tests\Feature;

use App\Filament\Pages\Placeholders\Orders;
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

        $this->assertSame('4', Orders::getNavigationBadge());
        $this->assertSame('warning', Orders::getNavigationBadgeColor());
        $this->assertSame('4 нови', Orders::getNavigationBadgeTooltip());

        NavBadge::register('orders.placed', fn () => 0);
        NavBadge::forget('orders.placed');
        $this->assertNull(Orders::getNavigationBadge());
    }

    public function test_placeholders_without_a_registered_counter_have_no_badge(): void
    {
        $this->assertNull(Orders::getNavigationBadge());
    }
}
