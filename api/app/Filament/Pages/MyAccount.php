<?php

namespace App\Filament\Pages;

use App\Filament\Support\Nav;
use App\Models\Admin;
use App\Services\Audit\AuditLogger;
use App\Support\SofiaDate;
use Carbon\CarbonImmutable;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Filament\Schemas\Schema;
use Filament\Support\Components\Attributes\Exposed;
use Filament\Support\Components\Attributes\Unexposed;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/**
 * "Акаунт" page of the demo (demo/admin/js/account.js): who am I, last login, change password, logout.
 *
 * @property-read Schema $form
 */
class MyAccount extends Page
{
    private const MIN_LENGTH = 12;

    private const MAX_LENGTH = 200;

    /** @var array<string, mixed>|null */
    public ?array $data = [];

    protected static ?string $navigationLabel = 'Моят акаунт';

    protected static ?string $title = 'Моят акаунт';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_ADMIN;

    protected static ?int $navigationSort = Nav::MY_ACCOUNT;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-user-circle';

    protected string $view = 'filament.pages.my-account';

    #[Unexposed]
    public function mount(): void
    {
        $this->form->fill();
    }

    #[Unexposed]
    public function defaultForm(Schema $schema): Schema
    {
        return $schema->statePath('data');
    }

    #[Unexposed]
    public function form(Schema $schema): Schema
    {
        // No required()/minLength(): the checks run in changePassword() so order and wording match the demo.
        return $schema->components([
            TextInput::make('current_password')
                ->label('Текуща парола')
                ->password()->revealable()->autocomplete('current-password'),
            TextInput::make('password')
                ->label('Нова парола')
                ->helperText('Поне 12 знака.')
                ->password()->revealable()->autocomplete('new-password'),
            TextInput::make('password_confirmation')
                ->label('Повторете новата парола')
                ->password()->revealable()->autocomplete('new-password'),
        ]);
    }

    public function getAdmin(): Admin
    {
        return Auth::guard('admin')->user();
    }

    /** "28.12.26, 17:05 (Европа/София)" for the previous sign-in, or "—". */
    public function previousLogin(): string
    {
        $stamp = session('admin_previous_login_at');

        return $stamp
            ? SofiaDate::format(CarbonImmutable::createFromTimestamp($stamp)).' (Европа/София)'
            : '—';
    }

    #[Exposed]
    public function changePassword(): void
    {
        $admin = $this->getAdmin();
        $current = (string) ($this->data['current_password'] ?? '');
        $new = (string) ($this->data['password'] ?? '');
        $repeat = (string) ($this->data['password_confirmation'] ?? '');

        if ($current === '' || $new === '' || $repeat === '') {
            $this->fail('current_password', 'Попълнете всички полета.');
        }

        $limiterKey = 'admin-password:'.$admin->getKey();

        if (RateLimiter::tooManyAttempts($limiterKey, 5)) {
            $this->fail('current_password', 'Твърде много неуспешни опити. Опитайте отново след 15 минути.');
        }

        if (! Hash::check($current, $admin->password)) {
            RateLimiter::hit($limiterKey, 900);
            $this->fail('current_password', 'Текущата парола е грешна.');
        }

        if ($new !== $repeat) {
            $this->fail('password_confirmation', 'Паролите не съвпадат.');
        }

        if (mb_strlen($new) < self::MIN_LENGTH || mb_strlen($new) > self::MAX_LENGTH) {
            $this->fail('password', 'Паролата трябва да е поне 12 знака.');
        }

        if (mb_strtolower($new) === mb_strtolower($admin->email)) {
            $this->fail('password', 'Паролата не може да съвпада с имейла.');
        }

        RateLimiter::clear($limiterKey);

        $changedAt = now();
        $admin->forceFill(['password' => $new, 'password_changed_at' => $changedAt])->save();

        // This session stays valid; every other one fails the check in EnsureAdminSessionFresh
        // (and Filament's AuthenticateSession, which compares the password hash).
        session([
            'admin_pwd_at' => $changedAt->timestamp,
            'password_hash_admin' => $admin->getAuthPassword(),
        ]);

        app(AuditLogger::class)->log('password', 'admin', (string) $admin->getKey(), 'Сменена парола', admin: $admin);

        Notification::make()->title('Паролата е сменена.')->success()->send();

        $this->form->fill();
    }

    private function fail(string $field, string $message): never
    {
        throw ValidationException::withMessages(["data.{$field}" => $message]);
    }
}
