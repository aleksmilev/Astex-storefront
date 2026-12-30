<?php

namespace App\Http\Resources;

use App\Models\Order;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * What the checkout and the confirmation page need about a fresh order: no item or internal data.
 * Totals follow the basket convention: shipping and subtotal as {ex_vat, inc_vat}, VAT as {ex_vat}, total as {inc_vat}.
 */
class OrderConfirmationResource extends JsonResource
{
    public static $wrap = 'data';

    public function __construct(Order $resource, private readonly ?string $token = null)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var Order $o */
        $o = $this->resource;

        return [
            'number' => $o->number,
            'status' => $o->status->value,
            'status_label' => $o->status->label(),
            'created_at' => $o->created_at->toIso8601String(),
            'email' => $o->email,
            'delivery_method' => $o->delivery_method->value,
            'totals' => [
                'subtotal' => Money::json($o->subtotal_cents),
                'shipping' => Money::json($o->shipping_cents),
                'vat' => ['ex_vat' => $o->vat_cents],
                'total' => ['inc_vat' => $o->total_cents],
            ],
            'items_count' => $o->itemsQty(),
            'confirmation_token' => $this->token,
        ];
    }
}
