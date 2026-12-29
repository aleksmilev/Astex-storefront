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
        $response = $next($request);

        $cookie = BasketOwner::fromRequest($request)->pendingCookie();
        if ($cookie !== null) {
            $response->headers->setCookie($cookie);
        }

        return $response;
    }
}
