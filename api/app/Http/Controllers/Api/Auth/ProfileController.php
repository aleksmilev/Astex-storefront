<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\UpdateProfileRequest;
use App\Http\Resources\MeResource;
use App\Services\Customers\CustomerProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

/** The signed-in customer's own data. */
class ProfileController extends Controller
{
    public function __construct(private readonly CustomerProfile $profile) {}

    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $customer = $request->user('customer');
        $emailChanged = $this->profile->update($customer, $request->validated());

        return (new MeResource($customer->refresh()))
            ->additional(['meta' => ['email_changed' => $emailChanged]])
            ->response()
            ->header('Cache-Control', 'no-store');
    }

    public function changePassword(ChangePasswordRequest $request): Response
    {
        $this->profile->changePassword($request, $request->user('customer'), $request->string('password')->toString());

        return response()->noContent()->header('Cache-Control', 'no-store');
    }
}
