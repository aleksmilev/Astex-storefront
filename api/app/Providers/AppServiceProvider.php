<?php

namespace App\Providers;

use App\Enums\InquiryStatus;
use App\Enums\OrderStatus;
use App\Filament\Support\NavBadge;
use App\Models\Brand;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\CategoryGroup;
use App\Models\Inquiry;
use App\Models\Order;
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
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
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

        // Navigation badge counters (see NavBadge): new inquiries and new (placed) orders.
        NavBadge::register('requests.new', fn (): int => Inquiry::query()->where('status', InquiryStatus::New->value)->count());
        NavBadge::register('orders.placed', fn (): int => Order::query()->where('status', OrderStatus::Placed->value)->count());

        // Basket writes: 60 per minute per IP.
        RateLimiter::for('baskets', fn (Request $request) => Limit::perMinute(60)
            ->by($request->ip())
            ->response(fn (Request $request, array $headers) => response()->json(
                ['message' => 'Твърде много заявки. Опитайте отново след малко.'],
                429,
                $headers,
            )));

        // Registration: 6 per minute and 30 per day per IP.
        RateLimiter::for('customer-register', function (Request $request) {
            $response = fn (Request $request, array $headers) => response()->json(
                ['message' => 'Твърде много опити. Опитайте отново по-късно.'],
                429,
                $headers,
            );

            return [
                Limit::perMinute(6)->by($request->ip())->response($response),
                Limit::perDay(30)->by($request->ip())->response($response),
            ];
        });

        // Resending the verification mail: 1 per minute and 6 per hour per customer.
        RateLimiter::for('verification-resend', function (Request $request) {
            $response = fn (Request $request, array $headers) => response()->json(
                ['message' => 'Изчакайте малко, преди да поискате нова връзка.'],
                429,
                $headers,
            );
            $key = (string) ($request->user('customer')?->getAuthIdentifier() ?? $request->ip());

            return [
                Limit::perMinute(1)->by($key)->response($response),
                Limit::perHour(6)->by($key)->response($response),
            ];
        });

        // Public forms (newsletter, contact, inquiries): 5 per minute and 30 per day per IP (config shop.public_forms_*).
        RateLimiter::for('public-forms', function (Request $request) {
            $response = fn (Request $request, array $headers) => response()->json(
                ['message' => 'Твърде много опити. Опитайте отново по-късно.'],
                429,
                $headers,
            );

            return [
                Limit::perMinute(config('shop.public_forms_per_minute'))->by($request->ip())->response($response),
                Limit::perDay(config('shop.public_forms_per_day'))->by($request->ip())->response($response),
            ];
        });
    }
}
