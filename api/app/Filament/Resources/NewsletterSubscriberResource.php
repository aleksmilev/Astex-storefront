<?php

namespace App\Filament\Resources;

use App\Enums\NewsletterStatus;
use App\Filament\Resources\NewsletterSubscriberResource\Pages\ListNewsletterSubscribers;
use App\Filament\Support\Nav;
use App\Models\NewsletterSubscriber;
use App\Services\Newsletter\NewsletterService;
use Filament\Actions\Action;
use Filament\Resources\Resource;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

/**
 * Newsletter subscribers (segment 08.8): read-only list with a status filter, a CSV export of the confirmed
 * addresses and a GDPR erase action. No create or edit: the storefront form is the only way in.
 */
class NewsletterSubscriberResource extends Resource
{
    protected static ?string $model = NewsletterSubscriber::class;

    protected static ?string $navigationLabel = 'Абонати за бюлетина';

    protected static ?string $modelLabel = 'абонат';

    protected static ?string $pluralModelLabel = 'Абонати за бюлетина';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::NEWSLETTER;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-envelope';

    protected static ?string $recordTitleAttribute = 'email';

    public static function canCreate(): bool
    {
        return false;
    }

    public static function canEdit(Model $record): bool
    {
        return false;
    }

    public static function table(Table $table): Table
    {
        $zone = config('shop.business_timezone');

        return $table
            ->columns([
                TextColumn::make('email')->label('Имейл')->searchable()->sortable(),
                TextColumn::make('status')
                    ->label('Статус')
                    ->badge()
                    ->formatStateUsing(fn (NewsletterStatus $state): string => $state->label())
                    ->color(fn (NewsletterStatus $state): string => $state->color()),
                TextColumn::make('created_at')->label('Абониран на')->dateTime('d.m.y, H:i', $zone)->sortable(),
                TextColumn::make('confirmed_at')->label('Потвърден на')->dateTime('d.m.y, H:i', $zone)->placeholder('—')->sortable(),
            ])
            ->defaultSort('created_at', 'desc')
            ->filters([
                SelectFilter::make('status')
                    ->label('Статус')
                    ->options(collect(NewsletterStatus::cases())->mapWithKeys(fn (NewsletterStatus $s) => [$s->value => $s->label()])->all()),
            ])
            ->recordActions([
                Action::make('erase')
                    ->label('Изтрий')
                    ->icon('heroicon-o-trash')
                    ->color('danger')
                    ->requiresConfirmation()
                    ->modalHeading('Изтриване на абонат')
                    ->modalDescription(fn (NewsletterSubscriber $record): string => "Адресът {$record->email} ще бъде изтрит окончателно.")
                    ->modalSubmitActionLabel('Изтрий')
                    ->action(function (NewsletterSubscriber $record): void {
                        app(NewsletterService::class)->erase($record);
                    })
                    ->successNotificationTitle('Абонатът е изтрит.'),
            ])
            ->emptyStateHeading('Все още няма абонати.')
            ->emptyStateDescription(null);
    }

    public static function getPages(): array
    {
        return ['index' => ListNewsletterSubscribers::route('/')];
    }
}
