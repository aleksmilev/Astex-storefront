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

/**
 * Tells the customer that the order was confirmed, shipped or cancelled (segment 14, rule 26). The status is read
 * when the mail is built, so it names what the order is now. Shows no internal fields (no admin note).
 */
class OrderStatusChangedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public readonly Order $order)
    {
        $this->afterCommit();
    }

    public function envelope(): Envelope
    {
        $what = match ($this->order->status->value) {
            'confirmed' => 'потвърдена',
            'shipped' => 'изпратена',
            default => 'отказана',
        };

        return new Envelope(subject: "Поръчка {$this->order->number} е {$what}");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.orders.status-changed', with: app(OrderMailData::class)->for($this->order));
    }
}
