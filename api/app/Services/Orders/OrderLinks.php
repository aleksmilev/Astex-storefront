<?php

namespace App\Services\Orders;

use App\Models\Order;
use Filament\Facades\Filament;

/** Links to an order: the admin detail page (shop emails). */
class OrderLinks
{
    public function adminUrl(Order $order): string
    {
        return rtrim(Filament::getPanel('admin')->getUrl(), '/').'/orders/'.$order->getKey().'/edit';
    }
}
