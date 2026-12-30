<?php

use App\Http\Middleware\BasketOwnerCookie;
use App\Http\Middleware\EnsureAdminSessionFresh;
use App\Http\Middleware\EnsureCustomerPasswordUnchanged;
use App\Http\Middleware\NoStoreResponse;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Sentry\Laravel\Integration;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // SPA cookie auth: requests from the stateful domains (SANCTUM_STATEFUL_DOMAINS) use the session and CSRF.
        $middleware->statefulApi();

        // The guest basket cookie must be readable and encrypted on every API request, stateful or not
        // (curl, tests). Laravel de-duplicates these classes when the stateful group adds them too.
        // EnsureCustomerPasswordUnchanged drops a stale customer login. It must run before `auth:customer` (so the
        // priority entry below) and before BasketOwnerCookie (so it is listed ahead of it).
        $middleware->api(append: [
            EncryptCookies::class,
            AddQueuedCookiesToResponse::class,
            EnsureCustomerPasswordUnchanged::class,
            BasketOwnerCookie::class,
        ]);

        $middleware->prependToPriorityList(before: AuthenticatesRequests::class, prepend: EnsureCustomerPasswordUnchanged::class);
        // Outside `auth:customer`, so a 401 is marked no-store too.
        $middleware->prependToPriorityList(before: AuthenticatesRequests::class, prepend: NoStoreResponse::class);

        // Admin session limits; also guards /api/editor/* (segment 15).
        $middleware->alias(['admin.fresh' => EnsureAdminSessionFresh::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $wantsJson = fn (Request $request): bool => $request->is('api/*') || $request->expectsJson();

        $exceptions->shouldRenderJsonWhen($wantsJson);

        // Reports unhandled exceptions to Sentry; does nothing without SENTRY_LARAVEL_DSN.
        Integration::handles($exceptions);

        $json = fn (string $message, int $status): JsonResponse => response()->json(['message' => $message], $status);

        // Laravel converts ModelNotFound, Authorization and TokenMismatch exceptions into
        // HTTP exceptions (404, 403, 419) before these renderers run. Validation errors keep
        // the framework's 422 {message, errors} shape; the messages come from lang/bg.
        $exceptions->render(function (NotFoundHttpException $e, Request $request) use ($wantsJson, $json) {
            return $wantsJson($request) ? $json('Не е намерено.', 404) : null;
        });
        $exceptions->render(function (AuthenticationException $e, Request $request) use ($wantsJson, $json) {
            return $wantsJson($request) ? $json('Необходим е вход.', 401) : null;
        });
        $exceptions->render(function (AccessDeniedHttpException $e, Request $request) use ($wantsJson, $json) {
            return $wantsJson($request) ? $json('Нямате достъп.', 403) : null;
        });
        $exceptions->render(function (MethodNotAllowedHttpException $e, Request $request) use ($wantsJson, $json) {
            return $wantsJson($request) ? $json('Методът не е разрешен.', 405) : null;
        });
        $exceptions->render(function (ThrottleRequestsException $e, Request $request) use ($wantsJson) {
            return $wantsJson($request)
                ? response()->json(['message' => 'Твърде много опити. Опитайте отново след малко.'], 429, $e->getHeaders())
                : null;
        });
        $exceptions->render(function (HttpExceptionInterface $e, Request $request) use ($wantsJson, $json) {
            if (! $wantsJson($request)) {
                return null;
            }

            return match ($e->getStatusCode()) {
                401 => $json('Необходим е вход.', 401),
                403 => $json('Нямате достъп.', 403),
                419 => $json('Сесията е изтекла. Презаредете страницата.', 419),
                default => $e->getStatusCode() >= 500
                    ? $json('Възникна грешка. Опитайте отново.', $e->getStatusCode())
                    : null,
            };
        });
        // Anything else is a 500. With APP_DEBUG=true the framework's debug output stays.
        $exceptions->render(function (Throwable $e, Request $request) use ($wantsJson, $json) {
            if (! $wantsJson($request)
                || config('app.debug')
                || $e instanceof ValidationException
                || $e instanceof HttpExceptionInterface) {
                return null;
            }

            return $json('Възникна грешка. Опитайте отново.', 500);
        });
    })->create();
