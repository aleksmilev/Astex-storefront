<?php

namespace App\Services\Orders;

use App\Filament\Resources\OrderResource;
use App\Models\Order;

/** Links to an order: the admin detail page (shop emails). */
class OrderLinks
{
    public function adminUrl(Order $order): string
    {
        return OrderResource::getUrl('edit', ['record' => $order], panel: 'admin');
    }
}
