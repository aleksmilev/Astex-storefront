<?php

namespace App\Notifications\Customer;

use App\Models\Customer;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\URL;

/**
 * The email-verification mail. The link is a signed API URL on the public domain (nginx and the dev proxy send
 * `/api` to Laravel). The signature covers the path only, so it does not depend on the host the proxy forwards.
 */
class VerifyEmailNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public const VALID_MINUTES = 60;

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(Customer $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Потвърдете имейла си в Astex')
            ->markdown('mail.customer.verify-email', [
                'name' => $notifiable->name,
                'url' => $this->verificationUrl($notifiable),
                'minutes' => self::VALID_MINUTES,
            ]);
    }

    public function verificationUrl(Customer $customer): string
    {
        $path = URL::temporarySignedRoute(
            'api.auth.verify-email',
            now()->addMinutes(self::VALID_MINUTES),
            ['id' => $customer->getKey(), 'hash' => sha1($customer->getEmailForVerification())],
            absolute: false,
        );

        return rtrim((string) config('app.frontend_url'), '/').$path;
    }
}
