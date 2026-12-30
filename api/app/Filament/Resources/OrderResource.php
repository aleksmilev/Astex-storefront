<?php

namespace App\Filament\Resources;

use App\Enums\OrderStatus;
use App\Filament\Resources\OrderResource\Pages\EditOrder;
use App\Filament\Resources\OrderResource\Pages\ListOrders;
use App\Filament\Support\HasNavBadge;
use App\Filament\Support\Nav;
use App\Models\Order;
use App\Support\Money;
use App\Support\SofiaDate;
use Filament\Actions\Action;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DatePicker;
use Filament\Resources\Resource;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Enums\FiltersLayout;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * «Поръчки» (segment 14.6–14.8): the demo's orders tab. Orders come only from the storefront checkout, so there is
 * no create or delete; staff open one to process it (14.7).
 */
class OrderResource extends Resource
{
    use HasNavBadge;

    /** The value of the status filter that shows every status. */
    public const ALL_STATUSES = 'all';

    protected static ?string $model = Order::class;

    protected static string $navBadgeKey = 'orders.placed';

    protected static ?string $slug = 'orders';

    protected static ?string $navigationLabel = 'Поръчки';

    protected static ?string $modelLabel = 'поръчка';

    protected static ?string $pluralModelLabel = 'поръчки';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::ORDERS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-shopping-bag';

    protected static ?string $recordTitleAttribute = 'number';

    public static function canCreate(): bool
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
            ->modifyQueryUsing(fn (Builder $query) => $query->withSum('items as items_qty_sum', 'qty'))
            ->columns([
                TextColumn::make('number')
                    ->label('Номер')
                    ->formatStateUsing(fn (string $state): string => '#'.$state)
                    ->weight('bold')
                    ->searchable(), // shows the search box; matching is done by searchUsing() below
                TextColumn::make('created_at')
                    ->label('Дата')
                    ->dateTime('d.m.y, H:i', config('shop.business_timezone'))
                    ->sortable(),
                TextColumn::make('customer_name')
                    ->label('Клиент')
                    ->state(fn (Order $record): string => static::clientName($record))
                    ->description(fn (Order $record): string => static::clientDetails($record))
                    ->wrap(),
                TextColumn::make('items_qty_sum')
                    ->label('Артикули')
                    ->state(fn (Order $record): string => $record->itemsQty().' бр.')
                    ->description(fn (Order $record): string => (string) $record->city),
                TextColumn::make('total_cents')
                    ->label('Обща стойност')
                    ->state(fn (Order $record): string => Money::format($record->total_cents))
                    ->sortable(),
                TextColumn::make('status')
                    ->label('Статус')
                    ->badge()
                    ->formatStateUsing(fn (OrderStatus $state): string => $state->label())
                    ->color(fn (OrderStatus $state): string => $state->color()),
            ])
            ->defaultSort('created_at', 'desc')
            ->paginated([20])
            ->defaultPaginationPageOption(20)
            ->searchPlaceholder('Номер, име, телефон, имейл, продукт…')
            ->searchDebounce('300ms')
            ->searchUsing(fn (Builder $query, string $search) => $query->search($search))
            ->description(fn (ListOrders $livewire): string => static::counter((int) $livewire->getFilteredTableQuery()?->count()))
            ->filters([
                SelectFilter::make('status')
                    ->label('Статус')
                    ->options([
                        ...collect(OrderStatus::cases())->mapWithKeys(fn (OrderStatus $s) => [$s->value => $s->label()])->all(),
                        self::ALL_STATUSES => 'Всички',
                    ])
                    ->default(OrderStatus::Placed->value)
                    ->selectablePlaceholder(false)
                    ->native(false)
                    ->query(fn (Builder $query, array $data) => match ($data['value'] ?? self::ALL_STATUSES) {
                        self::ALL_STATUSES, '' => $query,
                        default => $query->where('orders.status', $data['value']),
                    })
                    ->indicateUsing(fn (array $data): array => []),
                Filter::make('period')
                    ->schema([
                        DatePicker::make('from')->label('От дата')->timezone(config('shop.business_timezone')),
                        DatePicker::make('until')->label('До дата')->timezone(config('shop.business_timezone')),
                    ])
                    ->columns(2)
                    ->query(fn (Builder $query, array $data): Builder => $query->createdBetweenSofia(
                        filled($data['from'] ?? null) ? substr($data['from'], 0, 10) : null,
                        filled($data['until'] ?? null) ? substr($data['until'], 0, 10) : null,
                    ))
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
            ->recordUrl(fn (Order $record): string => static::getUrl('edit', ['record' => $record]))
            ->recordActions([
                EditAction::make()->label('Редактирай')->icon('heroicon-o-pencil-square'),
            ])
            ->emptyStateHeading(fn (ListOrders $livewire): string => $livewire->filtersAreDefault()
                ? 'Няма нови поръчки.'
                : 'Няма поръчки по избраните филтри.')
            ->emptyStateDescription('Променете филтрите или обновете списъка.')
            ->emptyStateIcon('heroicon-o-shopping-bag');
    }

    /** The customer's name, else the email, else a dash. */
    public static function clientName(Order $order): string
    {
        return filled($order->customer_name) ? $order->customer_name : (filled($order->email) ? $order->email : '—');
    }

    /** Company · phone · email, skipping empty parts. */
    public static function clientDetails(Order $order): string
    {
        return collect([$order->company, $order->phone, $order->email])->filter()->implode(' · ');
    }

    /** «1 поръчка» / «N поръчки». */
    public static function counter(int $count): string
    {
        return $count === 1 ? '1 поръчка' : "{$count} поръчки";
    }

    public static function getPages(): array
    {
        return [
            'index' => ListOrders::route('/'),
            'edit' => EditOrder::route('/{record}/edit'),
        ];
    }
}
