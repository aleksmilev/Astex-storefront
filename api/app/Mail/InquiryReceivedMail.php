<?php

namespace App\Mail;

use App\Models\Inquiry;
use App\Services\Content\ContentRepository;
use App\Services\Inquiries\InquiryValue;
use App\Support\Money;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** The auto-reply to the customer (segment 12, rule 8). Queued after the inquiry's transaction commits. */
class InquiryReceivedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public readonly Inquiry $inquiry)
    {
        $this->afterCommit();
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Получихме вашето запитване {$this->inquiry->number}");
    }

    public function content(): Content
    {
        $inquiry = $this->inquiry->loadMissing(['items', 'product']);
        $value = app(InquiryValue::class);
        $texts = app(ContentRepository::class)->all()['texts'];

        return new Content(
            markdown: 'mail.inquiries.received',
            with: [
                'inquiry' => $inquiry,
                'rows' => $value->lines($inquiry),
                'total' => Money::format($value->total($inquiry)),
                'company' => $texts['shared.company'] ?? '',
                'phone' => $texts['shared.phone'] ?? '',
                'email' => $texts['shared.email'] ?? '',
            ],
        );
    }
}
