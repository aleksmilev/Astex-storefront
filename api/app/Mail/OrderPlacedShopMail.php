<?php

namespace App\Mail;

use App\Models\Order;
use App\Services\Orders\OrderLinks;
use App\Services\Orders\OrderMailData;
use App\Support\Money;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** The notification to the shop (`shop.notify_email`) about a new order, with a link to the admin page. */
class OrderPlacedShopMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public readonly Order $order)
    {
        $this->afterCommit();
    }

    public function envelope(): Envelope
    {
        $total = Money::format($this->order->total_cents);

        return new Envelope(subject: "Нова поръчка {$this->order->number} – {$this->order->customer_name}, {$total}");
    }

    public function content(): Content
    {
        return new Content(
            markdown: 'mail.orders.placed-shop',
            with: [...app(OrderMailData::class)->for($this->order), 'adminUrl' => app(OrderLinks::class)->adminUrl($this->order)],
        );
    }
}
