<?php

namespace App\Mail;

use App\Models\Inquiry;
use App\Services\Inquiries\InquiryLinks;
use App\Services\Inquiries\InquiryValue;
use App\Support\Money;
use App\Support\SofiaDate;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** The notification to the shop (`shop.notify_email`) about a new inquiry (segment 12, rule 8). */
class NewInquiryMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public readonly Inquiry $inquiry)
    {
        $this->afterCommit();
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Ново запитване {$this->inquiry->number} – {$this->inquiry->kind->label()}");
    }

    public function content(): Content
    {
        $inquiry = $this->inquiry->loadMissing(['items', 'product']);
        $value = app(InquiryValue::class);
        $links = app(InquiryLinks::class);

        return new Content(
            markdown: 'mail.inquiries.new',
            with: [
                'inquiry' => $inquiry,
                'rows' => $value->lines($inquiry),
                'total' => Money::format($value->total($inquiry)),
                'received' => SofiaDate::format($inquiry->created_at),
                'adminUrl' => $links->adminUrl($inquiry),
                'productUrl' => $inquiry->product ? $links->productUrl($inquiry->product->slug) : null,
            ],
        );
    }
}
