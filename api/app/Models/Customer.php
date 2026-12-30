<?php

namespace App\Models;

use App\Notifications\Customer\ResetPasswordNotification;
use App\Notifications\Customer\VerifyEmailNotification;
use Database\Factories\CustomerFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

/**
 * A storefront customer. Separate identity from back-office admins (own table, own `customer` guard).
 * `email_verified_at`, `last_login_at` and `password_changed_at` are set by the auth services, never mass-assigned.
 */
#[Fillable(['name', 'email', 'password', 'phone', 'city', 'address', 'company', 'eik'])]
#[Hidden(['password', 'remember_token'])]
class Customer extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<CustomerFactory> */
    use HasFactory, Notifiable;

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'immutable_datetime',
            'last_login_at' => 'immutable_datetime',
            'password_changed_at' => 'immutable_datetime',
            'password' => 'hashed',
        ];
    }

    /** Emails are stored trimmed and lowercase. */
    protected function email(): Attribute
    {
        return Attribute::set(fn (string $value) => mb_strtolower(trim($value)));
    }

    /** Queued, Bulgarian, with a signed link (replaces the framework's English mail). */
    public function sendEmailVerificationNotification(): void
    {
        $this->notify(new VerifyEmailNotification);
    }

    /** Queued, Bulgarian; the link opens the storefront page `/nova-parola`. */
    public function sendPasswordResetNotification(#[\SensitiveParameter] $token): void
    {
        $this->notify(new ResetPasswordNotification($token));
    }

    /** The first word of the name ("" when the name is empty). */
    public function firstName(): string
    {
        return preg_split('/\s+/u', trim((string) $this->name), -1, PREG_SPLIT_NO_EMPTY)[0] ?? '';
    }

    /** First letters of the first two words, uppercase ("Мария Иванова" → "МИ"); "?" when there is no name. */
    public function initials(): string
    {
        $words = array_slice(preg_split('/\s+/u', trim((string) $this->name), -1, PREG_SPLIT_NO_EMPTY), 0, 2);

        if ($words === []) {
            return '?';
        }

        return mb_strtoupper(implode('', array_map(fn (string $word) => mb_substr($word, 0, 1), $words)));
    }
}
