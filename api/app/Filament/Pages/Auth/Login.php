<?php

namespace App\Filament\Pages\Auth;

use App\Models\Admin;
use App\Services\Audit\AuditLogger;
use Filament\Actions\Action;
use Filament\Auth\Http\Responses\Contracts\LoginResponse;
use Filament\Auth\Pages\Login as BaseLogin;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Schema;
use Filament\Support\Components\Attributes\Exposed;
use Filament\Support\Components\Attributes\Unexposed;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Admin login (demo/admin/js/auth.js `login`): one generic error for every kind of failure,
 * 5 failed attempts per email+IP in 15 minutes, 20 per IP, no "remember me".
 */
class Login extends BaseLogin
{
    private const MAX_PER_EMAIL = 5;

    private const MAX_PER_IP = 20;

    private const DECAY_SECONDS = 900;

    #[Exposed]
    public function authenticate(): ?LoginResponse
    {
        $email = Str::lower(trim((string) ($this->data['email'] ?? '')));
        $password = (string) ($this->data['password'] ?? '');

        if ($email === '' || $password === '') {
            $this->fail('Попълнете имейл и парола.');
        }

        $emailKey = "admin-login:{$email}|".request()->ip();
        $ipKey = 'admin-login-ip:'.request()->ip();

        if (RateLimiter::tooManyAttempts($emailKey, self::MAX_PER_EMAIL) || RateLimiter::tooManyAttempts($ipKey, self::MAX_PER_IP)) {
            $this->fail('Твърде много неуспешни опити. Опитайте отново след 15 минути.');
        }

        $admin = Admin::query()->whereRaw('lower(email) = ?', [$email])->first();

        if (! $admin || ! $admin->is_active) {
            // Same work as a real check, so timing does not reveal whether the account exists.
            Hash::check($password, $this->dummyHash());
            $this->failCredentials($emailKey, $ipKey);
        }

        if (! Hash::check($password, $admin->password)) {
            $this->failCredentials($emailKey, $ipKey);
        }

        RateLimiter::clear($emailKey);

        $previousLogin = $admin->last_login_at;

        Auth::guard('admin')->login($admin);
        session()->regenerate();
        session([
            'admin_login_at' => now()->timestamp,
            'admin_last_seen_at' => now()->timestamp,
            'admin_pwd_at' => $admin->password_changed_at?->timestamp ?? 0,
            'admin_previous_login_at' => $previousLogin?->timestamp,
        ]);

        $admin->forceFill(['last_login_at' => now()])->saveQuietly();

        app(AuditLogger::class)->log('login', 'admin', (string) $admin->getKey(), 'Вход', admin: $admin);

        return app(LoginResponse::class);
    }

    private function failCredentials(string $emailKey, string $ipKey): never
    {
        RateLimiter::hit($emailKey, self::DECAY_SECONDS);
        RateLimiter::hit($ipKey, self::DECAY_SECONDS);

        $this->data['password'] = '';

        $this->fail('Невалиден имейл или парола.');
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['data.email' => $message]);
    }

    private function dummyHash(): string
    {
        return Cache::rememberForever('admin-login-dummy-hash', fn () => Hash::make(Str::random(40)));
    }

    #[Unexposed]
    public function form(Schema $schema): Schema
    {
        return $schema->components([
            $this->getEmailFormComponent(),
            $this->getPasswordFormComponent(),
        ]);
    }

    protected function getEmailFormComponent(): Component
    {
        // No `required()`/`email()`: the browser and Filament would show their own wording instead of ours.
        return TextInput::make('email')
            ->label('Имейл')
            ->markAsRequired()
            ->autocomplete('username')
            ->autofocus();
    }

    protected function getPasswordFormComponent(): Component
    {
        return TextInput::make('password')
            ->label('Парола')
            ->markAsRequired()
            ->password()
            ->revealable()
            ->autocomplete('current-password');
    }

    protected function getAuthenticateFormAction(): Action
    {
        return parent::getAuthenticateFormAction()->label('Вход');
    }

    #[Unexposed]
    public function getTitle(): string|Htmlable
    {
        return 'Административен вход';
    }

    #[Unexposed]
    public function getHeading(): string|Htmlable|null
    {
        return 'Административен вход';
    }
}
