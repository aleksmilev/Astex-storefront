<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Foundation\Events\Dispatchable;

/** An order was stored and its transaction committed (segment 14.4 listens and queues the emails). */
class OrderPlaced
{
    use Dispatchable;

    public function __construct(public readonly Order $order) {}
}
