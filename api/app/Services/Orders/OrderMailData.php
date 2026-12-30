<?php

namespace App\Services\Orders;

use App\Models\Order;
use App\Models\OrderItem;
use App\Services\Content\ContentRepository;
use App\Support\Money;
use App\Support\SofiaDate;

/** What the order emails render: formatted amounts, the delivery text and the shop's contact texts. */
class OrderMailData
{
    public function __construct(private readonly ContentRepository $content) {}

    /** @return array<string, mixed> */
    public function for(Order $order): array
    {
        $order->loadMissing('items');
        $texts = $this->content->all()['texts'];

        return [
            'order' => $order,
            'received' => SofiaDate::formatDateTime($order->created_at),
            'rows' => $order->items->map(fn (OrderItem $item) => [
                'item' => $item,
                'options' => collect($item->options)->map(fn (array $o) => $o['label'].': '.$o['choice'])->implode(', '),
                'unit' => Money::format($item->unit_cents),
                'line' => Money::format($item->line_cents),
            ])->all(),
            'subtotal' => Money::format($order->subtotal_cents),
            'shipping' => $order->shipping_cents > 0 ? Money::format($order->shipping_cents) : 'Безплатно',
            'vat' => Money::format($order->vat_cents),
            'vatPercent' => rtrim(rtrim(number_format($order->vat_rate_bp / 100, 2, ',', ''), '0'), ','),
            'total' => Money::format($order->total_cents),
            'officeAddress' => $texts['shared.address'] ?? '',
            'company' => $texts['shared.company'] ?? '',
            'phone' => $texts['shared.phone'] ?? '',
            'email' => $texts['shared.email'] ?? '',
        ];
    }
}
