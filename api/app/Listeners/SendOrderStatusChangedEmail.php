<?php

namespace App\Listeners;

use App\Events\OrderStatusChanged;
use App\Mail\OrderStatusChangedMail;
use Illuminate\Support\Facades\Mail;
use Throwable;

/** Queues the customer's status email. A mail problem is reported but never undoes the saved order. */
class SendOrderStatusChangedEmail
{
    public function handle(OrderStatusChanged $event): void
    {
        try {
            Mail::to($event->order->email)->queue(new OrderStatusChangedMail($event->order));
        } catch (Throwable $e) {
            report($e);
        }
    }
}
