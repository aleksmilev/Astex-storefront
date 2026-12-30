<?php

namespace App\Http\Resources;

use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The signed-in customer as the storefront sees them. No timestamps and no raw verification date.
 *
 * @mixin Customer
 */
class MeResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'first_name' => $this->firstName(),
            'initials' => $this->initials(),
            'email' => $this->email,
            'email_verified' => $this->hasVerifiedEmail(),
            'phone' => $this->phone,
            'city' => $this->city,
            'address' => $this->address,
            'company' => $this->company,
            'eik' => $this->eik,
        ];
    }
}
