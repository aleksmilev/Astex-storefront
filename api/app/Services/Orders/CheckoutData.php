<?php

namespace App\Services\Orders;

use App\Enums\DeliveryMethod;

/** The validated checkout form. Text is already trimmed; empty optional fields are null. */
final readonly class CheckoutData
{
    public function __construct(
        public string $name,
        public string $email,
        public string $phone,
        public string $city,
        public DeliveryMethod $delivery,
        public ?string $address = null,
        public ?string $company = null,
        public ?string $eik = null,
        public ?string $notes = null,
        public bool $vatShown = false,
    ) {}

    /** @param  array<string, mixed>  $v  Validated request data. */
    public static function fromValidated(array $v): self
    {
        return new self(
            name: (string) $v['name'],
            email: (string) $v['email'],
            phone: (string) $v['phone'],
            city: (string) $v['city'],
            delivery: DeliveryMethod::from((string) $v['delivery_method']),
            address: $v['address'] ?? null,
            company: $v['company'] ?? null,
            eik: $v['eik'] ?? null,
            notes: $v['notes'] ?? null,
            vatShown: (bool) ($v['vat_shown'] ?? false),
        );
    }
}
