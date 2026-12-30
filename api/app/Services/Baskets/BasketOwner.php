<?php

namespace App\Services\Baskets;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Cookie;

/**
 * Who owns the baskets of this request: the logged-in customer, otherwise the guest identified by the
 * encrypted httpOnly cookie `astex_guest` (a UUID v4). Reads never create a token; the first write does.
 * One instance lives per request (kept in the request attributes), so the service that issues the token and
 * the BasketOwnerCookie middleware that sends the cookie see the same object.
 */
final class BasketOwner
{
    private const ATTRIBUTE = 'basket_owner';

    private bool $cookieWanted = false;

    private bool $forget = false;

    private function __construct(
        public readonly ?int $customerId,
        public private(set) ?string $guestToken,
    ) {}

    public static function fromRequest(Request $request): self
    {
        $existing = $request->attributes->get(self::ATTRIBUTE);
        if ($existing instanceof self) {
            return $existing;
        }

        $owner = self::resolve($request);
        $request->attributes->set(self::ATTRIBUTE, $owner);

        return $owner;
    }

    private static function resolve(Request $request): self
    {
        // The customer guard arrives with segment 13; until then every owner is a guest.
        $customerId = config('auth.guards.customer') !== null
            ? Auth::guard('customer')->user()?->getAuthIdentifier()
            : null;

        $token = $request->cookie(config('shop.guest_cookie.name'));
        $token = is_string($token) && Str::isUuid($token) ? strtolower($token) : null;

        return new self($customerId !== null ? (int) $customerId : null, $token);
    }

    /** For tests and jobs that have no request. */
    public static function forCustomer(int $customerId): self
    {
        return new self($customerId, null);
    }

    public static function forGuest(?string $token): self
    {
        return new self(null, $token);
    }

    public function isCustomer(): bool
    {
        return $this->customerId !== null;
    }

    /** True when there is nothing to read: no customer and no guest cookie. */
    public function isEmpty(): bool
    {
        return $this->customerId === null && $this->guestToken === null;
    }

    /**
     * Called by a basket write. A guest gets a token on the first write, and the cookie is (re)sent so its
     * lifetime restarts. A customer owner has no token and no cookie.
     */
    public function ensureToken(): ?string
    {
        if ($this->customerId !== null) {
            return null;
        }

        $this->guestToken ??= (string) Str::uuid();
        $this->cookieWanted = true;

        return $this->guestToken;
    }

    /** Queues an expired cookie: segment 13 calls this after merging the guest baskets and on logout. */
    public function forgetGuestCookie(): void
    {
        $this->forget = true;
        $this->cookieWanted = false;
        $this->guestToken = null;
    }

    /** The cookie the response must carry, if any. EncryptCookies encrypts it on the way out. */
    public function pendingCookie(): ?Cookie
    {
        $name = config('shop.guest_cookie.name');

        if ($this->forget) {
            return $this->make($name, '', -2628000);
        }

        if ($this->cookieWanted && $this->guestToken !== null) {
            return $this->make($name, $this->guestToken, 60 * 24 * (int) config('shop.guest_cookie.days'));
        }

        return null;
    }

    private function make(string $name, string $value, int $minutes): Cookie
    {
        return cookie($name, $value, $minutes, '/', null, (bool) config('session.secure'), true, false, 'lax');
    }
}
