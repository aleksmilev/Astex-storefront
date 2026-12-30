<?php

namespace App\Http\Resources;

use App\Enums\OrderEventType;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\OrderItem;
use App\Services\Baskets\BasketPricer;
use App\Services\Media\ImageStorage;
use App\Support\Money;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One order as its customer sees it (segment 14, rule 28). `admin_note` and `proforma_number` are never exposed;
 * the history lists status changes only, oldest first; the latest shipment reference is a plain field.
 */
class MeOrderResource extends JsonResource
{
    public static $wrap = 'data';

    public function __construct(Order $resource)
    {
        parent::__construct($resource);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var Order $o */
        $o = $this->resource;
        $o->loadMissing(['items.product.category', 'events']);

        return [
            'number' => $o->number,
            'created_at' => $o->created_at->toIso8601String(),
            'status' => $o->status->value,
            'status_label' => $o->status->label(),
            'items' => $o->items->map(fn (OrderItem $i) => $this->item($i))->all(),
            'totals' => [
                'subtotal' => Money::json($o->subtotal_cents),
                'shipping' => Money::json($o->shipping_cents),
                'vat' => ['ex_vat' => $o->vat_cents],
                'total' => ['inc_vat' => $o->total_cents],
            ],
            'delivery' => [
                'method' => $o->delivery_method->value,
                'method_label' => $o->delivery_method->label(),
                'city' => $o->city,
                'address' => $o->address,
            ],
            'customer' => [
                'name' => $o->customer_name,
                'email' => $o->email,
                'phone' => $o->phone,
                'company' => $o->company,
                'eik' => $o->eik,
            ],
            'notes' => $o->notes,
            'history' => $o->events
                ->filter(fn (OrderEvent $e) => $e->type === OrderEventType::Status)
                ->reverse()
                ->values()
                ->map(fn (OrderEvent $e) => [
                    'at' => $e->created_at->toIso8601String(),
                    'label' => OrderStatus::tryFrom((string) $e->to)?->label() ?? (string) $e->to,
                ])
                ->all(),
            'shipment_ref' => $o->shipment_ref,
            'is_paid' => $o->is_paid,
            'payment_label' => $o->is_paid ? 'Платена' : 'Очаква плащане',
        ];
    }

    /** @return array<string, mixed> */
    private function item(OrderItem $i): array
    {
        $product = $i->product;
        $visible = $product !== null && BasketPricer::isVisible($product);

        return [
            'name' => $i->name,
            'sku' => $i->sku,
            'options' => $i->options,
            'qty' => $i->qty,
            'unit' => Money::json($i->unit_cents),
            'line' => Money::json($i->line_cents),
            'image' => $i->image_path ? app(ImageStorage::class)->url($i->image_path) : null,
            'slug' => $visible ? $product->slug : null,
        ];
    }
}
