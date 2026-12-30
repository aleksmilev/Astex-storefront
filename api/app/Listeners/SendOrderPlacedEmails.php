<?php

namespace App\Listeners;

use App\Events\OrderPlaced;
use App\Mail\OrderPlacedCustomerMail;
use App\Mail\OrderPlacedShopMail;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Queues the customer's confirmation and the shop's notification once the order is committed. A mail problem
 * is reported but never fails the checkout: the order is already stored.
 */
class SendOrderPlacedEmails
{
    public function handle(OrderPlaced $event): void
    {
        $order = $event->order;

        try {
            Mail::to($order->email)->queue(new OrderPlacedCustomerMail($order));

            $shop = config('shop.notify_email');
            if (filled($shop)) {
                Mail::to($shop)->queue(new OrderPlacedShopMail($order));
            } else {
                Log::warning('SHOP_NOTIFY_EMAIL is empty: the shop gets no email about new orders.');
            }
        } catch (Throwable $e) {
            report($e);
        }
    }
}
