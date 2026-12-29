<?php

namespace App\Services\Newsletter;

use App\Enums\NewsletterStatus;
use App\Mail\NewsletterConfirmation;
use App\Models\NewsletterSubscriber;
use App\Services\Audit\AuditLogger;
use App\Support\SofiaDate;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/**
 * Newsletter double opt-in (segment 08, rule 12). Callers always answer "we sent an email", whatever happened,
 * so the API never reveals whether an address is already subscribed.
 */
class NewsletterService
{
    /** A pending subscriber gets a new confirmation email at most this often. */
    public const RESEND_AFTER_MINUTES = 10;

    public function __construct(private readonly AuditLogger $audit) {}

    public static function normalize(string $email): string
    {
        return mb_strtolower(trim($email));
    }

    public function subscribe(string $email, ?string $ip, string $consent): void
    {
        $email = self::normalize($email);
        $subscriber = $this->find($email);

        if ($subscriber === null) {
            try {
                $subscriber = NewsletterSubscriber::create([
                    'email' => $email,
                    'status' => NewsletterStatus::Pending,
                    'token' => Str::random(40),
                    'consent_text' => $consent,
                    'ip' => $ip,
                ]);
            } catch (UniqueConstraintViolationException) {
                return; // a parallel request just created it, which already sent the email
            }
            $this->sendConfirmation($subscriber);

            return;
        }

        switch ($subscriber->status) {
            case NewsletterStatus::Confirmed:
                return;
            case NewsletterStatus::Unsubscribed:
                $subscriber->update([
                    'status' => NewsletterStatus::Pending,
                    'consent_text' => $consent,
                    'ip' => $ip,
                    'confirmed_at' => null,
                    'unsubscribed_at' => null,
                ]);
                $this->sendConfirmation($subscriber);

                return;
            case NewsletterStatus::Pending:
                $sentAt = $subscriber->confirmation_sent_at;
                if ($sentAt === null || $sentAt->lte(now()->subMinutes(self::RESEND_AFTER_MINUTES))) {
                    $this->sendConfirmation($subscriber);
                }

                return;
        }
    }

    /** @return bool false for an unknown token */
    public function confirm(string $token): bool
    {
        $subscriber = $this->byToken($token);
        if ($subscriber === null) {
            return false;
        }

        if ($subscriber->status !== NewsletterStatus::Confirmed) {
            $subscriber->update([
                'status' => NewsletterStatus::Confirmed,
                'confirmed_at' => now(),
                'unsubscribed_at' => null,
            ]);
        }

        return true;
    }

    /** @return bool false for an unknown token */
    public function unsubscribe(string $token): bool
    {
        $subscriber = $this->byToken($token);
        if ($subscriber === null) {
            return false;
        }

        if ($subscriber->status !== NewsletterStatus::Unsubscribed) {
            $subscriber->update(['status' => NewsletterStatus::Unsubscribed, 'unsubscribed_at' => now()]);
        }

        return true;
    }

    /** GDPR erasure from the admin list: the row is removed and the action is journaled. */
    public function erase(NewsletterSubscriber $subscriber): void
    {
        $email = $subscriber->email;
        $id = (string) $subscriber->getKey();
        $subscriber->delete();

        $this->audit->log('delete', 'newsletter_subscriber', $id, "Изтрит абонат: {$email}");
    }

    /**
     * Writes the confirmed subscribers as CSV: UTF-8 BOM, `;` separator, CRLF (opens correctly in Excel).
     *
     * @param  resource  $handle
     */
    public function writeConfirmedCsv($handle): void
    {
        fwrite($handle, "\xEF\xBB\xBF");
        $this->csvRow($handle, ['Имейл', 'Потвърден на']);

        NewsletterSubscriber::query()
            ->where('status', NewsletterStatus::Confirmed)
            ->orderBy('confirmed_at')
            ->orderBy('id')
            ->each(fn (NewsletterSubscriber $s) => $this->csvRow($handle, [
                $s->email,
                SofiaDate::format($s->confirmed_at),
            ]));
    }

    public function csvFileName(): string
    {
        return 'abonati-'.SofiaDate::today().'.csv';
    }

    private function find(string $email): ?NewsletterSubscriber
    {
        return NewsletterSubscriber::query()->whereRaw('lower(email) = ?', [$email])->first();
    }

    private function byToken(string $token): ?NewsletterSubscriber
    {
        return strlen($token) === 40 ? NewsletterSubscriber::query()->where('token', $token)->first() : null;
    }

    private function sendConfirmation(NewsletterSubscriber $subscriber): void
    {
        $subscriber->update(['confirmation_sent_at' => now()]);
        Mail::to($subscriber->email)->queue(new NewsletterConfirmation($subscriber->token));
    }

    /**
     * @param  resource  $handle
     * @param  list<string>  $row
     */
    private function csvRow($handle, array $row): void
    {
        // A cell starting with = + - @ would run as a formula in a spreadsheet.
        $row = array_map(fn (string $cell) => preg_match('/^[=+\-@\t\r]/', $cell) ? "'".$cell : $cell, $row);
        fputcsv($handle, $row, ';', '"', '', "\r\n");
    }
}
