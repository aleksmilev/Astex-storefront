<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\MeResource;
use App\Models\Customer;
use App\Services\Customers\CustomerSessions;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/** Customer sign-in state for the storefront (cookie auth on the `customer` guard). */
class CustomerAuthController extends Controller
{
    public const LOGIN_FAILED = 'Невалиден имейл или парола.';

    public const LOGIN_THROTTLED = 'Твърде много неуспешни опити. Опитайте отново след 15 минути.';

    private const LOGIN_MAX_ATTEMPTS = 5;

    private const LOGIN_DECAY_SECONDS = 900;

    /** Hash of a random string, checked when the email is unknown so the response time does not give it away. */
    private const DUMMY_HASH = '$2y$12$Zk9dYb7Jw1x3k5n0pQmXruJ1m3o5cX8bW2vQe6tYhA4sLfG7uNdKi';

    public function __construct(private readonly CustomerSessions $sessions) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $customer = Customer::query()->create($request->safe()->only(['name', 'email', 'password']));

        $this->sessions->signIn($request, $customer);
        event(new Registered($customer));

        return (new MeResource($customer))->response()->setStatusCode(201)->header('Cache-Control', 'no-store');
    }

    public function login(LoginRequest $request): JsonResponse|MeResource
    {
        $email = $request->string('email')->toString();
        $key = "customer-login:{$email}|{$request->ip()}";

        if (RateLimiter::tooManyAttempts($key, self::LOGIN_MAX_ATTEMPTS)) {
            return response()->json(['message' => self::LOGIN_THROTTLED], 429)->header('Cache-Control', 'no-store');
        }

        $customer = Customer::query()->whereRaw('lower(email) = ?', [$email])->first();
        $valid = Hash::check($request->string('password')->toString(), $customer?->password ?? self::DUMMY_HASH);

        if ($customer === null || ! $valid) {
            RateLimiter::hit($key, self::LOGIN_DECAY_SECONDS);

            throw ValidationException::withMessages(['email' => [self::LOGIN_FAILED]]);
        }

        RateLimiter::clear($key);
        $this->sessions->signIn($request, $customer);

        return (new MeResource($customer))->response()->header('Cache-Control', 'no-store');
    }

    public function logout(Request $request): Response
    {
        $this->sessions->signOut($request);

        return response()->noContent()->header('Cache-Control', 'no-store');
    }

    /** Sends the verification mail again. Nothing to do (and no error) when the email is already verified. */
    public function resendVerification(Request $request): Response
    {
        $customer = $request->user('customer');

        if (! $customer->hasVerifiedEmail()) {
            $customer->sendEmailVerificationNotification();
        }

        return response()->noContent()->header('Cache-Control', 'no-store');
    }

    /** 200 with `{data: null}` for guests, so the client needs no error handling for the common case. */
    public function me(): JsonResponse
    {
        $customer = Auth::guard('customer')->user();

        $response = $customer === null
            ? response()->json(['data' => null])
            : (new MeResource($customer))->response();

        return $response->header('Cache-Control', 'no-store');
    }
}
