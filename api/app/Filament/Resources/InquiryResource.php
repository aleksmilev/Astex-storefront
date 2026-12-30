<?php

namespace App\Filament\Resources;

use App\Enums\InquiryKind;
use App\Enums\InquiryStatus;
use App\Filament\Resources\InquiryResource\Pages\ListInquiries;
use App\Filament\Resources\InquiryResource\Pages\ViewInquiry;
use App\Filament\Support\HasNavBadge;
use App\Filament\Support\Nav;
use App\Models\Inquiry;
use App\Support\SofiaDate;
use Filament\Actions\Action;
use Filament\Actions\ViewAction;
use Filament\Forms\Components\DatePicker;
use Filament\Resources\Resource;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Enums\FiltersLayout;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * «Запитвания» (segment 12.4–12.5): the demo's requests tab. Inquiries come only from the storefront, so there is
 * no create, edit or delete; staff open one to process it (status, internal note, history).
 */
class InquiryResource extends Resource
{
    use HasNavBadge;

    protected static ?string $model = Inquiry::class;

    protected static string $navBadgeKey = 'requests.new';

    protected static ?string $slug = 'inquiries';

    protected static ?string $navigationLabel = 'Запитвания';

    protected static ?string $modelLabel = 'запитване';

    protected static ?string $pluralModelLabel = 'запитвания';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::INQUIRIES;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-envelope';

    protected static ?string $recordTitleAttribute = 'number';

    public static function canCreate(): bool
    {
        return false;
    }

    public static function canEdit(Model $record): bool
    {
        return false;
    }

    public static function canDelete(Model $record): bool
    {
        return false;
    }

    public static function canDeleteAny(): bool
    {
        return false;
    }

    public static function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn (Builder $query) => $query->withCount('items'))
            ->columns([
                TextColumn::make('number')
                    ->label('Номер')
                    ->weight('bold')
                    ->searchable(), // shows the search box; matching is done by searchUsing() below
                TextColumn::make('created_at')
                    ->label('Дата')
                    ->dateTime('d.m.y, H:i', config('shop.business_timezone'))
                    ->sortable(),
                TextColumn::make('kind')
                    ->label('Вид')
                    ->badge()
                    ->formatStateUsing(fn (InquiryKind $state): string => $state->label())
                    ->color(fn (InquiryKind $state): string => $state->color()),
                TextColumn::make('name')
                    ->label('Клиент')
                    ->description(fn (Inquiry $record): string => collect([$record->company, $record->phone, $record->email])->filter()->implode(' · '))
                    ->wrap(),
                TextColumn::make('message')
                    ->label('Съобщение')
                    ->state(fn (Inquiry $record): string => static::excerpt($record))
                    ->wrap(),
                TextColumn::make('status')
                    ->label('Статус')
                    ->badge()
                    ->formatStateUsing(fn (InquiryStatus $state): string => $state->label())
                    ->color(fn (InquiryStatus $state): string => $state->color()),
            ])
            ->defaultSort('created_at', 'desc')
            ->paginated([20])
            ->defaultPaginationPageOption(20)
            ->searchPlaceholder('Име, фирма, имейл, телефон, съобщение…')
            ->searchDebounce('300ms')
            ->searchUsing(fn (Builder $query, string $search) => static::applySearch($query, $search))
            ->filters([
                SelectFilter::make('kind')
                    ->label('Вид')
                    ->placeholder('Всички')
                    ->native(false)
                    ->options(collect(InquiryKind::cases())->mapWithKeys(fn (InquiryKind $k) => [$k->value => $k->pluralLabel()])->all()),
                SelectFilter::make('status')
                    ->label('Статус')
                    ->options([
                        ...collect(InquiryStatus::cases())->mapWithKeys(fn (InquiryStatus $s) => [$s->value => $s->pluralLabel()])->all(),
                        'all' => 'Всички',
                    ])
                    ->default(InquiryStatus::New->value)
                    ->selectablePlaceholder(false)
                    ->native(false)
                    ->query(fn (Builder $query, array $data) => match ($data['value'] ?? InquiryStatus::New->value) {
                        'all' => $query,
                        default => $query->where('inquiries.status', $data['value'] ?? InquiryStatus::New->value),
                    }),
                Filter::make('period')
                    ->schema([
                        DatePicker::make('from')->label('От дата')->timezone(config('shop.business_timezone')),
                        DatePicker::make('until')->label('До дата')->timezone(config('shop.business_timezone')),
                    ])
                    ->columns(2)
                    ->query(fn (Builder $query, array $data): Builder => $query
                        ->when($data['from'] ?? null, fn (Builder $q, string $date) => $q->where('inquiries.created_at', '>=', SofiaDate::startOfDayUtc(substr($date, 0, 10))))
                        ->when($data['until'] ?? null, fn (Builder $q, string $date) => $q->where('inquiries.created_at', '<=', SofiaDate::endOfDayUtc(substr($date, 0, 10)))))
                    ->indicateUsing(function (array $data): array {
                        $indicators = [];
                        if ($data['from'] ?? null) {
                            $indicators[] = 'От дата: '.SofiaDate::formatDate(substr($data['from'], 0, 10));
                        }
                        if ($data['until'] ?? null) {
                            $indicators[] = 'До дата: '.SofiaDate::formatDate(substr($data['until'], 0, 10));
                        }

                        return $indicators;
                    }),
            ])
            ->filtersLayout(FiltersLayout::AboveContent)
            ->deferFilters(false)
            ->filtersFormColumns(3)
            ->filtersResetAction(fn (Action $action) => $action->label('Изчисти'))
            ->recordUrl(fn (Inquiry $record): string => static::getUrl('view', ['record' => $record]))
            ->recordActions([
                ViewAction::make()->label('Отвори')->icon('heroicon-o-pencil-square'),
            ])
            ->emptyStateHeading('Няма запитвания по избраните филтри.')
            ->emptyStateDescription('Променете филтрите или обновете списъка.')
            ->emptyStateIcon('heroicon-o-envelope');
    }

    /** The first 80 characters of the message, else "N артикула" (a quote with items), else a dash. */
    public static function excerpt(Inquiry $inquiry): string
    {
        if (filled($inquiry->message)) {
            return Str::limit(preg_replace('/\s+/u', ' ', trim($inquiry->message)) ?? '', 80, '');
        }

        $count = (int) ($inquiry->items_count ?? $inquiry->items()->count());

        return $count > 0 ? ($count === 1 ? '1 артикул' : "{$count} артикула") : '—';
    }

    /**
     * Case- and whitespace-insensitive match over name, company, email, phone, message and the number
     * (a leading `#` is dropped): a phone typed as `+359 88 123` finds `+35988123`.
     */
    public static function applySearch(Builder $query, string $search): void
    {
        $needle = preg_replace('/\s+/u', '', mb_strtolower(ltrim(trim($search), '#'))) ?? '';

        if ($needle === '') {
            return;
        }

        $like = '%'.addcslashes($needle, '\\%_').'%';
        $query->whereRaw(
            "regexp_replace(lower(concat_ws(' ', inquiries.number, inquiries.name, inquiries.company, inquiries.email, inquiries.phone, inquiries.message)), '\\s', '', 'g') like ?",
            [$like],
        );
    }

    public static function getPages(): array
    {
        return [
            'index' => ListInquiries::route('/'),
            'view' => ViewInquiry::route('/{record}'),
        ];
    }
}
