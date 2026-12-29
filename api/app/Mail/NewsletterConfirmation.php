<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * The double opt-in email. The links point at the API routes on the public domain (nginx sends `/api` to
 * Laravel), which redirect to the storefront's `/abonament` page.
 */
class NewsletterConfirmation extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public readonly string $token) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Потвърдете абонамента си за Astex');
    }

    public function content(): Content
    {
        $base = rtrim((string) config('app.frontend_url'), '/').'/api/newsletter';

        return new Content(
            markdown: 'mail.newsletter.confirmation',
            with: [
                'confirmUrl' => "{$base}/confirm/{$this->token}",
                'unsubscribeUrl' => "{$base}/unsubscribe/{$this->token}",
            ],
        );
    }
}
