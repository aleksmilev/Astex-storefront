<?php

namespace App\Filament\Resources;

use App\Filament\Resources\AdminResource\Pages\CreateAdmin;
use App\Filament\Resources\AdminResource\Pages\EditAdmin;
use App\Filament\Resources\AdminResource\Pages\ListAdmins;
use App\Filament\Support\Nav;
use App\Models\Admin;
use App\Rules\AdminPassword;
use App\Services\Admins\AdminManager;
use App\Services\Admins\AdminRuleException;
use Closure;
use Filament\Actions\Action;
use Filament\Actions\EditAction;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/** Staff accounts. Equal rights, no roles, no hard delete; accounts are activated and deactivated. */
class AdminResource extends Resource
{
    protected static ?string $model = Admin::class;

    protected static ?string $navigationLabel = 'Администратори';

    protected static ?string $modelLabel = 'администратор';

    protected static ?string $pluralModelLabel = 'Администратори';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_ADMIN;

    protected static ?int $navigationSort = Nav::ADMINS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-users';

    protected static ?string $recordTitleAttribute = 'name';

    public static function canDelete(Model $record): bool
    {
        return false;
    }

    public static function canDeleteAny(): bool
    {
        return false;
    }

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('name')->label('Име')->required()->maxLength(120),
            TextInput::make('email')
                ->label('Имейл')
                ->required()
                ->email()
                ->maxLength(190)
                ->rule(fn (?Admin $record): Closure => function (string $attribute, mixed $value, Closure $fail) use ($record): void {
                    $taken = Admin::query()
                        ->whereRaw('lower(email) = ?', [mb_strtolower(trim((string) $value))])
                        ->when($record, fn ($query) => $query->whereKeyNot($record->getKey()))
                        ->exists();

                    if ($taken) {
                        $fail('Този имейл вече се използва.');
                    }
                }),
            TextInput::make('password')
                ->label('Парола')
                ->helperText('Поне 12 знака.')
                ->password()->revealable()
                ->required()->autocomplete('new-password')
                ->rule(fn (Get $get): AdminPassword => new AdminPassword($get('email')))
                ->visibleOn('create'),
            TextInput::make('password_confirmation')
                ->label('Повторете паролата')
                ->password()->revealable()
                ->required()->autocomplete('new-password')
                ->same('password')
                ->validationMessages(['same' => 'Паролите не съвпадат.'])
                ->dehydrated(false)
                ->visibleOn('create'),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('name')->label('Име')->searchable()->sortable(),
                TextColumn::make('email')->label('Имейл')->searchable(),
                TextColumn::make('is_active')
                    ->label('Статус')
                    ->badge()
                    ->formatStateUsing(fn (bool $state): string => $state ? 'Активен' : 'Деактивиран')
                    ->color(fn (bool $state): string => $state ? 'success' : 'gray'),
                TextColumn::make('last_login_at')
                    ->label('Последен вход')
                    ->dateTime('d.m.y, H:i', config('shop.business_timezone'))
                    ->placeholder('—'),
            ])
            ->defaultSort('name')
            ->recordActions([
                EditAction::make()->label('Редактирай'),
                Action::make('deactivate')
                    ->label('Деактивирай')
                    ->color('danger')
                    ->icon('heroicon-o-no-symbol')
                    ->visible(fn (Admin $record): bool => $record->is_active)
                    ->requiresConfirmation()
                    ->modalHeading('Деактивиране на администратор')
                    ->modalDescription('Администраторът няма да може да влиза в панела.')
                    ->modalSubmitActionLabel('Деактивирай')
                    ->action(function (Admin $record): void {
                        static::runRule(fn () => app(AdminManager::class)->deactivate($record, Auth::guard('admin')->user()), 'Администраторът е деактивиран.');
                    }),
                Action::make('activate')
                    ->label('Активирай')
                    ->color('success')
                    ->icon('heroicon-o-check-circle')
                    ->visible(fn (Admin $record): bool => ! $record->is_active)
                    ->action(function (Admin $record): void {
                        static::runRule(fn () => app(AdminManager::class)->activate($record), 'Администраторът е активиран.');
                    }),
            ]);
    }

    /** Runs an AdminManager call and reports the outcome as a notification. */
    private static function runRule(Closure $call, string $success): void
    {
        try {
            $call();
        } catch (AdminRuleException $e) {
            Notification::make()->title($e->getMessage())->danger()->send();

            return;
        }

        Notification::make()->title($success)->success()->send();
    }

    public static function getPages(): array
    {
        return [
            'index' => ListAdmins::route('/'),
            'create' => CreateAdmin::route('/create'),
            'edit' => EditAdmin::route('/{record}/edit'),
        ];
    }
}
