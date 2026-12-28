<?php

namespace Tests\Feature;

use App\Support\SofiaDate;
use Carbon\Carbon;
use Tests\TestCase;

class ShopConfigTest extends TestCase
{
    public function test_it_returns_the_shop_rules(): void
    {
        Carbon::setTestNow('2026-12-31 22:30:00'); // 2027-01-01 in Sofia

        $response = $this->getJson('/api/shop-config')->assertOk();

        $response->assertExactJson([
            'currency' => 'EUR',
            'vat_rate_bp' => 2000,
            'quantity_tiers' => [
                ['min_qty' => 10, 'discount_bp' => 500],
                ['min_qty' => 5, 'discount_bp' => 300],
            ],
            'shipping' => ['delivery_cents' => 590, 'pickup_cents' => 0],
            'business_timezone' => 'Europe/Sofia',
            'today' => '2027-01-01',
        ]);
        $this->assertSame('2027-01-01', SofiaDate::today());
        $this->assertStringContainsString('max-age=300', $response->headers->get('Cache-Control'));
        $this->assertStringContainsString('public', $response->headers->get('Cache-Control'));

        Carbon::setTestNow();
    }

    public function test_values_come_from_config(): void
    {
        config(['shop.shipping_cents' => 700, 'shop.vat_rate_bp' => 1900]);

        $this->getJson('/api/shop-config')
            ->assertJsonPath('shipping.delivery_cents', 700)
            ->assertJsonPath('vat_rate_bp', 1900);
    }

    public function test_route_is_named(): void
    {
        $this->assertSame(url('/api/shop-config'), route('api.shop-config'));
    }
}
