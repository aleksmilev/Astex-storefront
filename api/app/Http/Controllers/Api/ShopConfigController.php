<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\SofiaDate;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

/** Public shop rules for the client pricing mirror. `today` is the Sofia date, so the client clock never decides. */
class ShopConfigController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $today = SofiaDate::today();

        $data = Cache::remember("shop-config:$today", 300, fn () => [
            'currency' => config('shop.currency'),
            'vat_rate_bp' => (int) config('shop.vat_rate_bp'),
            'quantity_tiers' => array_map(
                fn (array $t) => ['min_qty' => $t[0], 'discount_bp' => $t[1]],
                config('shop.quantity_tiers'),
            ),
            'shipping' => [
                'delivery_cents' => (int) config('shop.shipping_cents'),
                'pickup_cents' => 0,
            ],
            'business_timezone' => config('shop.business_timezone'),
            'today' => $today,
        ]);

        return response()->json($data)->header('Cache-Control', 'public, max-age=300');
    }
}
