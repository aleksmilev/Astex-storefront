<?php

use App\Http\Controllers\Api\ShopConfigController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    $check = function (callable $fn): string {
        try {
            $fn();

            return 'ok';
        } catch (Throwable) {
            return 'fail';
        }
    };

    $db = $check(fn () => DB::select('select 1'));
    $redis = $check(fn () => Redis::connection()->ping());
    $ok = $db === 'ok' && $redis === 'ok';

    return response()->json([
        'status' => $ok ? 'ok' : 'fail',
        'db' => $db,
        'redis' => $redis,
    ], $ok ? 200 : 503);
});

Route::get('/shop-config', ShopConfigController::class)->name('api.shop-config');
