<?php

namespace App\Http\Controllers\Admin;

use App\Models\Order;
use Illuminate\Contracts\View\View;

/** The printable order page (segment 14, rule 39). A standalone page without the admin chrome. */
class OrderPrintController
{
    public function __invoke(Order $order): View
    {
        return view('admin.orders.print', ['order' => $order->load('items')]);
    }
}
