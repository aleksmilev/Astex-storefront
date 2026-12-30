<?php

namespace App\Mail;

use App\Models\Order;
use App\Services\Orders\OrderMailData;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** The order confirmation to the customer (segment 14, rule 26). Shows no internal fields. */
class OrderPlacedCustomerMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public readonly Order $order)
    {
        $this->afterCommit();
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Поръчка {$this->order->number} е приета – Astex");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.orders.placed-customer', with: app(OrderMailData::class)->for($this->order));
    }
}
