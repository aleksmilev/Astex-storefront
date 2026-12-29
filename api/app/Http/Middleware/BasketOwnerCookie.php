<?php

namespace App\Http\Middleware;

use App\Services\Baskets\BasketOwner;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sends the `astex_guest` cookie when a basket write issued or used a guest token (or when the owner asked
 * to forget it). Runs inside EncryptCookies, so the value on the wire is encrypted.
 */
class BasketOwnerCookie
{
    public function handle(Request $request, Closure $next): Response
    {
        // Resolved before the controller runs: a FormRequest copies the request attributes when it is created,
        // so the owner must already be in them for the controller and this middleware to share one object.
        $owner = BasketOwner::fromRequest($request);

        $response = $next($request);

        $cookie = $owner->pendingCookie();
        if ($cookie !== null) {
            $response->headers->setCookie($cookie);
        }

        return $response;
    }
}
