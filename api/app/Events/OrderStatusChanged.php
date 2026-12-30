<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Foundation\Events\Dispatchable;

/** An admin changed an order's status and asked to tell the customer (only for statuses that notify). */
class OrderStatusChanged
{
    use Dispatchable;

    public function __construct(public readonly Order $order) {}
}
