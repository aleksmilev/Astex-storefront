<?php

namespace App\Http\Middleware;

use App\Services\Catalog\CatalogCache;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

/**
 * Serves public catalog GET responses from the cache. Only successful responses and "not found, but it moved"
 * answers (404 with a redirect hint) are stored; plain 404s and validation errors always hit the application.
 */
class CacheCatalogResponse
{
    public const CACHE_CONTROL = 'public, max-age=60';

    public function __construct(private readonly CatalogCache $cache) {}

    public function handle(Request $request, Closure $next): SymfonyResponse
    {
        if (! $request->isMethodCacheable() || $request->route() === null) {
            return $next($request);
        }

        $name = (string) ($request->route()->getName() ?? $request->path());
        $params = ['route' => $request->route()->parameters(), 'query' => $request->query()];
        $key = $this->cache->key($name, $params);

        $stored = Cache::get($key);

        if ($stored === null) {
            $response = $next($request);

            if (! $this->cacheable($response)) {
                return $response;
            }

            $stored = ['status' => $response->getStatusCode(), 'body' => $response->getContent()];
            $this->cache->remember($name, $params, fn () => $stored);
        }

        return (new Response($stored['body'], $stored['status'], ['Content-Type' => 'application/json']))
            ->header('Cache-Control', self::CACHE_CONTROL);
    }

    private function cacheable(SymfonyResponse $response): bool
    {
        $status = $response->getStatusCode();

        if ($status === 200) {
            return true;
        }

        return $status === 404 && str_contains((string) $response->getContent(), '"redirect"');
    }
}
