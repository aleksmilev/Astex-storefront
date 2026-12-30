<?php

use App\Http\Controllers\Api\Auth\CustomerAuthController;
use App\Http\Controllers\Api\Auth\PasswordResetController;
use App\Http\Controllers\Api\Auth\ProfileController;
use App\Http\Controllers\Api\Auth\VerifyEmailController;
use App\Http\Controllers\Api\BasketController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\ContentController;
use App\Http\Controllers\Api\EditorController;
use App\Http\Controllers\Api\FavoritesController;
use App\Http\Controllers\Api\HomeController;
use App\Http\Controllers\Api\InfoPageController;
use App\Http\Controllers\Api\InquiryController;
use App\Http\Controllers\Api\MenuController;
use App\Http\Controllers\Api\MeOrdersController;
use App\Http\Controllers\Api\NewsletterController;
use App\Http\Controllers\Api\PackController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\QuoteController;
use App\Http\Controllers\Api\ShopConfigController;
use App\Http\Middleware\CacheCatalogResponse;
use App\Http\Middleware\EnsureEditorAdmin;
use App\Http\Middleware\NoStoreResponse;
use Illuminate\Support\Facades\Auth;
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

// Site content (segment 06): cached under the content version, see ContentCache.
Route::get('/content', ContentController::class)->name('api.content');
Route::get('/home', [HomeController::class, 'show'])->name('api.home');
Route::get('/info-pages', [InfoPageController::class, 'index'])->name('api.info-pages.index');
Route::get('/info-pages/{slug}', [InfoPageController::class, 'show'])->name('api.info-pages.show');

// Public catalog (segment 05): cached under the catalog version, see CatalogCache.
Route::middleware(CacheCatalogResponse::class)->group(function () {
    Route::get('/menu', MenuController::class)->name('api.menu');
    Route::get('/products', [ProductController::class, 'index'])->name('api.products.index');
    Route::get('/products/recommended', [ProductController::class, 'recommended'])->name('api.products.recommended');
    Route::get('/products/{slug}', [ProductController::class, 'show'])->name('api.products.show');
    Route::get('/packs', [PackController::class, 'index'])->name('api.packs.index');
    Route::get('/categories/{slug}', [CategoryController::class, 'show'])->name('api.categories.show');
});

// Baskets (segment 07): personal, never cached.
Route::get('/baskets', [BasketController::class, 'index'])->name('api.baskets.index');

Route::middleware('throttle:baskets')->group(function () {
    Route::post('/cart/items', [CartController::class, 'store'])->name('api.cart.store');
    Route::patch('/cart/items/{item}', [CartController::class, 'update'])->whereNumber('item')->name('api.cart.update');
    Route::delete('/cart/items/{item}', [CartController::class, 'destroy'])->whereNumber('item')->name('api.cart.destroy');

    Route::post('/quote/items', [QuoteController::class, 'store'])->name('api.quote.store');
    Route::patch('/quote/items/{item}', [QuoteController::class, 'update'])->whereNumber('item')->name('api.quote.update');
    Route::delete('/quote/items/{item}', [QuoteController::class, 'destroy'])->whereNumber('item')->name('api.quote.destroy');

    Route::post('/favorites/{product}', [FavoritesController::class, 'store'])->whereNumber('product')->name('api.favorites.store');
    Route::delete('/favorites/{product}', [FavoritesController::class, 'destroy'])->whereNumber('product')->name('api.favorites.destroy');
});

// Newsletter: the subscribe form is rate limited; the email links are plain redirects to /abonament.
Route::post('/newsletter', [NewsletterController::class, 'store'])->middleware('throttle:public-forms')->name('api.newsletter.store');
Route::get('/newsletter/confirm/{token}', [NewsletterController::class, 'confirm'])->name('api.newsletter.confirm');
Route::get('/newsletter/unsubscribe/{token}', [NewsletterController::class, 'unsubscribe'])->name('api.newsletter.unsubscribe');

// Visual editor (segment 15). The session probe is public; everything else needs the admin login (401 guest, 403 customer).
Route::prefix('editor')->middleware(['web', NoStoreResponse::class, 'admin.fresh'])->group(function () {
    Route::get('/session', [EditorController::class, 'session'])->name('api.editor.session');

    Route::middleware([EnsureEditorAdmin::class, 'throttle:60,1'])->group(function () {
        Route::post('/logout', [EditorController::class, 'logout'])->name('api.editor.logout');
        Route::get('/registry', [EditorController::class, 'registry'])->name('api.editor.registry');
        Route::put('/content/{group}', [EditorController::class, 'saveGroup'])->name('api.editor.content.save');
        Route::delete('/content/{group}', [EditorController::class, 'resetGroup'])->name('api.editor.content.reset');
        Route::post('/images', [EditorController::class, 'uploadImage'])->name('api.editor.images');
        Route::get('/info-pages/{slug}', [EditorController::class, 'infoPage'])->name('api.editor.info.show');
        Route::put('/info-pages/{slug}', [EditorController::class, 'saveInfoPage'])->name('api.editor.info.save');
    });
});

// Checkout (segment 14): places an order from the cart; the confirmation lookup needs only its signed token.
Route::post('/checkout', [CheckoutController::class, 'store'])->middleware('throttle:10,1')->name('api.checkout');
Route::get('/orders/confirmation/{token}', [CheckoutController::class, 'confirmation'])->name('api.orders.confirmation');

// Lead forms (segment 12): quote list, website request, product question, contact message. Same limiter as the newsletter.
Route::middleware('throttle:public-forms')->prefix('inquiries')->group(function () {
    Route::post('/quote', [InquiryController::class, 'quote'])->name('api.inquiries.quote');
    Route::post('/website', [InquiryController::class, 'website'])->name('api.inquiries.website');
    Route::post('/question', [InquiryController::class, 'question'])->name('api.inquiries.question');
    Route::post('/contact', [InquiryController::class, 'contact'])->name('api.inquiries.contact');
});

// Customer accounts (segment 13): stateful cookie auth on the `customer` guard. Responses are never cached.
Route::middleware(NoStoreResponse::class)->group(function () {
    Route::get('/me', [CustomerAuthController::class, 'me'])->name('api.me');
    Route::middleware('auth:customer')->group(function () {
        Route::put('/me', [ProfileController::class, 'update'])->name('api.me.update');
        Route::get('/me/orders', [MeOrdersController::class, 'index'])->name('api.me.orders');
        Route::get('/me/orders/{number}', [MeOrdersController::class, 'show'])->name('api.me.orders.show');
        Route::put('/me/password', [ProfileController::class, 'changePassword'])->middleware('throttle:10,15')->name('api.me.password');
    });
    Route::prefix('auth')->group(function () {
        Route::post('/register', [CustomerAuthController::class, 'register'])->middleware('throttle:customer-register')->name('api.auth.register');
        Route::post('/login', [CustomerAuthController::class, 'login'])->name('api.auth.login');
        Route::post('/logout', [CustomerAuthController::class, 'logout'])->middleware('auth:customer')->name('api.auth.logout');
        Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])->name('api.auth.forgot-password');
        Route::post('/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:10,15')->name('api.auth.reset-password');
        Route::post('/email/verification-notification', [CustomerAuthController::class, 'resendVerification'])
            ->middleware(['auth:customer', 'throttle:verification-resend'])->name('api.auth.verification-notification');
        Route::get('/verify-email/{id}/{hash}', [VerifyEmailController::class, 'verify'])
            ->whereNumber('id')->middleware('throttle:6,1')->name('api.auth.verify-email');
    });
});
