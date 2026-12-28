<?php

namespace App\Providers;

use App\Services\Pricing\PriceCalculator;
use Filament\Support\Facades\FilamentTimezone;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(PriceCalculator::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Filament shows dates in business time; storage stays UTC.
        FilamentTimezone::set(config('shop.business_timezone'));
    }
}
