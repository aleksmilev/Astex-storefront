<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ends the customer login of every other device after a password change (general plan rule 27).
 *
 * The session keeps a fingerprint of the password hash taken at login (see `stamp()`). When the stored hash no
 * longer matches, this session's customer login is dropped for this device only: the remember token is not touched
 * (it was already rotated by the password change). The request carries on as a guest, so public pages still work
 * and routes behind `auth:customer` answer 401 on their own.
 *
 * Runs in the `api` group right after the session starts and before anything that reads the customer guard
 * (the basket owner cookie), so a stale session never acts as the customer, not even once.
 */
class EnsureCustomerPasswordUnchanged
{
    public const SESSION_KEY = 'customer_pwd_stamp';

    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->hasSession()) {
            return $next($request);
        }

        $guard = Auth::guard('customer');
        $customer = $guard->user();

        if ($customer !== null) {
            $session = $request->session();

            // A session that did not come through our login (restored by the remember cookie, for example)
            // adopts the current fingerprint. A remember cookie of a replaced password is already invalid.
            if (! $session->has(self::SESSION_KEY)) {
                $session->put(self::SESSION_KEY, self::fingerprint($customer->getAuthPassword()));
            } elseif (! hash_equals((string) $session->get(self::SESSION_KEY), self::fingerprint($customer->getAuthPassword()))) {
                $guard->logoutCurrentDevice();
                $session->forget(self::SESSION_KEY);
            }
        }

        return $next($request);
    }

    /** Remembers the current password hash in the session. Call after login and after a password change. */
    public static function stamp(Request $request, string $passwordHash): void
    {
        $request->session()->put(self::SESSION_KEY, self::fingerprint($passwordHash));
    }

    private static function fingerprint(string $passwordHash): string
    {
        return hash_hmac('sha256', $passwordHash, (string) config('app.key'));
    }
}
