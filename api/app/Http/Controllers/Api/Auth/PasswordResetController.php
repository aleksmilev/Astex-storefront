<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Resources\MeResource;
use App\Models\Customer;
use App\Services\Customers\CustomerSessions;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Forgot and reset password for customers (general plan rules 15–19). */
class PasswordResetController extends Controller
{
    public const SENT = 'Ако има профил с този имейл, изпратихме инструкции за нова парола. Проверете пощата си.';

    public const INVALID_LINK = 'Връзката е невалидна или е изтекла. Поискайте нова.';

    public function __construct(private readonly CustomerSessions $sessions) {}

    /**
     * Always answers 200 with the same text, whether or not the email has an account and even when a limit
     * (3 per email per 15 minutes, 10 per IP per hour) stops the mail: the response never leaks existence.
     */
    public function forgot(ForgotPasswordRequest $request): JsonResponse
    {
        $email = $request->string('email')->toString();

        if ($this->allowed($email, (string) $request->ip())) {
            Password::broker('customers')->sendResetLink(['email' => $email]);
        }

        return response()->json(['message' => self::SENT])->header('Cache-Control', 'no-store');
    }

    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        $status = Password::broker('customers')->reset(
            $request->only('email', 'token', 'password', 'password_confirmation'),
            function (Customer $customer, string $password): void {
                $customer->forceFill([
                    'password' => $password,
                    'password_changed_at' => now(),
                    'remember_token' => Str::random(60),
                ])->save();

                event(new PasswordReset($customer));
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['token' => [self::INVALID_LINK]]);
        }

        $customer = Customer::query()->whereRaw('lower(email) = ?', [$request->string('email')->toString()])->firstOrFail();
        $this->sessions->signIn($request, $customer);

        return (new MeResource($customer))->response()->header('Cache-Control', 'no-store');
    }

    private function allowed(string $email, string $ip): bool
    {
        $emailKey = "customer-forgot-email:{$email}";
        $ipKey = "customer-forgot-ip:{$ip}";

        if (RateLimiter::tooManyAttempts($emailKey, 3) || RateLimiter::tooManyAttempts($ipKey, 10)) {
            return false;
        }

        RateLimiter::hit($emailKey, 900);
        RateLimiter::hit($ipKey, 3600);

        return true;
    }
}
