<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** One row of the customer's order list. Nothing internal. */
class MeOrderListResource extends JsonResource
{
    public static $wrap = null;

    public function __construct(Order $resource)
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
            'created_at' => $o->created_at->toIso8601String(),
            'items_qty' => $o->itemsQty(),
            'total' => ['ex_vat' => $o->subtotal_cents + $o->shipping_cents, 'inc_vat' => $o->total_cents],
            'status' => $o->status->value,
            'status_label' => $o->status->label(),
        ];
    }
}
