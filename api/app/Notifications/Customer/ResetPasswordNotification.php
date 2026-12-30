<?php

namespace App\Notifications\Customer;

use App\Models\Customer;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** The password-reset mail. The button opens the storefront page `/nova-parola`, which posts the token to the API. */
class ResetPasswordNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public readonly string $token) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(Customer $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Нова парола за Astex')
            ->markdown('mail.customer.reset-password', [
                'name' => $notifiable->name,
                'url' => $this->resetUrl($notifiable),
                'minutes' => (int) config('auth.passwords.customers.expire'),
            ]);
    }

    public function resetUrl(Customer $customer): string
    {
        $query = http_build_query(['token' => $this->token, 'email' => $customer->getEmailForPasswordReset()], '', '&', PHP_QUERY_RFC3986);

        return rtrim((string) config('app.frontend_url'), '/').'/nova-parola?'.$query;
    }
}
