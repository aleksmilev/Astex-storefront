<?php

use App\Services\Catalog\CatalogCache;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Promotions start and end on Sofia calendar dates: retire the cached catalog responses at Sofia midnight.
Schedule::call(fn () => app(CatalogCache::class)->bump())
    ->name('catalog-cache-bump')
    ->dailyAt('00:00')
    ->timezone(config('shop.business_timezone'));

// Guest baskets idle for more than 90 days.
Schedule::command('baskets:prune')
    ->name('baskets-prune')
    ->dailyAt('03:30')
    ->timezone(config('shop.business_timezone'));

// Expired password reset tokens (the `customers` broker uses the shared password_reset_tokens table).
Schedule::command('auth:clear-resets customers')
    ->name('customer-reset-tokens-prune')
    ->dailyAt('03:45')
    ->timezone(config('shop.business_timezone'));

// Images uploaded in the visual editor and never saved.
Schedule::command('content:prune-images')
    ->name('content-images-prune')
    ->dailyAt('04:00')
    ->timezone(config('shop.business_timezone'));

// Failed queue jobs are kept for 30 days.
Schedule::command('queue:prune-failed --hours=720')
    ->name('failed-jobs-prune')
    ->dailyAt('04:15')
    ->timezone(config('shop.business_timezone'));

// Daily e-mail to the shop while there are failed jobs.
Schedule::command('queue:failed-alert')
    ->name('failed-jobs-alert')
    ->dailyAt('08:00')
    ->timezone(config('shop.business_timezone'));
