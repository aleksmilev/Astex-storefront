<?php

namespace App\Providers;

use App\Models\Brand;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\CategoryGroup;
use App\Models\Pack;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductOptionChoice;
use App\Models\ProductOptionGroup;
use App\Models\SlugRedirect;
use App\Observers\CatalogObserver;
use App\Observers\ProductHomeListObserver;
use App\Services\Content\HtmlSanitizer;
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
        $this->app->singleton(HtmlSanitizer::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Filament shows dates in business time; storage stays UTC.
        FilamentTimezone::set(config('shop.business_timezone'));

        foreach ([
            Category::class, CategoryGroup::class, CategoryAttribute::class, Brand::class, Product::class,
            ProductImage::class, ProductOptionGroup::class, ProductOptionChoice::class, Pack::class, SlugRedirect::class,
        ] as $model) {
            $model::observe(CatalogObserver::class);
        }

        Product::observe(ProductHomeListObserver::class);
    }
}
