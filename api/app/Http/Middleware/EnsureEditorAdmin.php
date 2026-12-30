<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gate of the visual editor API: 401 for a guest, 403 for a signed-in customer, the admin passes.
 * Runs after `admin.fresh`, which has already ended an expired admin session (401).
 */
class EnsureEditorAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        if (Auth::guard('admin')->check()) {
            return $next($request);
        }

        if (Auth::guard('customer')->check()) {
            return response()->json(['message' => 'Нямате достъп.'], 403);
        }

        return response()->json(['message' => 'Необходим е вход.'], 401);
    }
}
