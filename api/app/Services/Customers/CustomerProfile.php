<?php

namespace App\Services\Customers;

use App\Http\Middleware\EnsureCustomerPasswordUnchanged;
use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;

/** Profile data and password changes for a signed-in customer (rules 24–27). */
class CustomerProfile
{
    /**
     * Saves the profile. A changed email clears the verification and sends a new link.
     *
     * @param  array<string, mixed>  $data  validated profile fields
     * @return bool whether the email changed
     */
    public function update(Customer $customer, array $data): bool
    {
        $customer->fill($data);
        $emailChanged = $customer->isDirty('email');

        if ($emailChanged) {
            $customer->email_verified_at = null;
        }

        $customer->save();

        if ($emailChanged) {
            $customer->sendEmailVerificationNotification();
        }

        return $emailChanged;
    }

    /**
     * Sets the new password. Other devices are ended (their session fingerprint no longer matches), the
     * remember token is replaced, and this session gets the new fingerprint and the new remember cookie.
     */
    public function changePassword(Request $request, Customer $customer, string $password): void
    {
        $customer->forceFill([
            'password' => $password,
            'password_changed_at' => now(),
            'remember_token' => Str::random(60),
        ])->save();

        EnsureCustomerPasswordUnchanged::stamp($request, $customer->getAuthPassword());
        Auth::guard('customer')->login($customer, remember: true);
    }
}
