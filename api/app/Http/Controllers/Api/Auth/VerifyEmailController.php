<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** The target of the link in the verification email. It needs no login: the signed URL is the proof. */
class VerifyEmailController extends Controller
{
    public function verify(Request $request, int $id, string $hash): RedirectResponse
    {
        $customer = $request->hasValidRelativeSignature() ? Customer::query()->find($id) : null;

        $ok = $customer !== null && hash_equals(sha1($customer->getEmailForVerification()), $hash);

        if ($ok && ! $customer->hasVerifiedEmail() && $customer->markEmailAsVerified()) {
            event(new Verified($customer));
        }

        return redirect()->away(rtrim((string) config('app.frontend_url'), '/').'/profil?verified='.($ok ? '1' : '0'));
    }
}
