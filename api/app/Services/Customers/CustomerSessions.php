<?php

namespace App\Services\Customers;

use App\Http\Middleware\EnsureCustomerPasswordUnchanged;
use App\Models\Customer;
use App\Services\Baskets\BasketMergeService;
use App\Services\Baskets\BasketOwner;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Starts and ends the customer's login on the session (cookie auth). Register, login and password reset all
 * sign in through `signIn()`, so remember-me, the session fingerprint and the guest-basket merge happen once.
 */
class CustomerSessions
{
    public function __construct(private readonly BasketMergeService $merge) {}

    /** Logs the customer in with remember-me, regenerates the session and merges the guest baskets (api/docs/baskets.md). */
    public function signIn(Request $request, Customer $customer): void
    {
        Auth::guard('customer')->login($customer, remember: true);
        $request->session()->regenerate();

        $customer->forceFill(['last_login_at' => now()])->save();
        EnsureCustomerPasswordUnchanged::stamp($request, $customer->getAuthPassword());

        $owner = BasketOwner::fromRequest($request);
        if ($owner->guestToken !== null) {
            $this->merge->merge($owner->guestToken, $customer->id);
        }
        $owner->forgetGuestCookie();
    }

    /**
     * Ends the customer login only: an admin signed into the same browser keeps their session. The remember
     * token is replaced, so the remember cookie no longer works anywhere.
     */
    public function signOut(Request $request): void
    {
        Auth::guard('customer')->logout();

        $request->session()->forget(EnsureCustomerPasswordUnchanged::SESSION_KEY);
        $request->session()->regenerateToken();

        BasketOwner::fromRequest($request)->forgetGuestCookie();
    }
}
