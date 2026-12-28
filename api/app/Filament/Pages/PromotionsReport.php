<?php

namespace App\Filament\Pages;

use App\Enums\DiscountKind;
use App\Filament\Resources\ProductResource;
use App\Filament\Support\Nav;
use App\Filament\Support\PricePreview;
use App\Models\Product;
use App\Support\Money;
use App\Support\SofiaDate;
use Filament\Actions\Action;
use Filament\Pages\Page;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Columns\ViewColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;

/** Read-only overview of every product discount and its state on the Sofia calendar date. */
class PromotionsReport extends Page implements HasTable
{
    use InteractsWithTable;

    protected static ?string $slug = 'promotions';

    protected static ?string $navigationLabel = 'Промоции';

    protected static ?string $title = 'Промоции';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::PROMOTIONS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-tag';

    protected string $view = 'filament.pages.promotions-report';

    private const LABELS = ['active' => 'Активна', 'scheduled' => 'Планирана', 'expired' => 'Изтекла', 'none' => 'Без намаление'];

    /** "Активни: 5 · Планирани: 0 · Изтекли: 1", from one grouped query over non-archived products. */
    public function statsLine(): string
    {
        $counts = Product::query()->where('is_archived', false)->withPromoStatus()->toBase()
            ->reorder()->get()->countBy('promo_status');

        return 'Активни: '.($counts['active'] ?? 0).' · Планирани: '.($counts['scheduled'] ?? 0).' · Изтекли: '.($counts['expired'] ?? 0);
    }

    public function table(Table $table): Table
    {
        $today = SofiaDate::today();

        return $table
            ->query(fn (): Builder => Product::query()->where('products.is_archived', false)
                ->withPromoStatus($today)->orderByPromoStatus($today)
                ->with(['category', 'images']))
            ->heading('Продукти с промоции')
            ->description(fn (): string => ProductResource::counter($this->getFilteredTableQuery()->count()))
            ->paginated([25, 50, 100])
            ->defaultPaginationPageOption(25)
            ->columns([
                ViewColumn::make('thumb')->label('')->view('filament.tables.product-thumb'),
                TextColumn::make('name')->label('Продукт')->searchable()->wrap()
                    ->description(fn (Product $record): string => "{$record->sku} · {$record->category->name}"),
                TextColumn::make('promo_status')->label('Състояние')->badge()
                    ->formatStateUsing(fn (string $state): string => self::LABELS[$state])
                    ->color(fn (string $state): string => match ($state) {
                        'active' => 'success', 'scheduled' => 'info', default => 'gray',
                    }),
                TextColumn::make('detail')->label('Намаление')->state(fn (Product $record): string => self::detail($record)),
                TextColumn::make('selling')->label('Цена')
                    ->state(fn (Product $record): ?string => $record->promo_status === 'active' ? Money::format($record->price($today)->selling) : null),
            ])
            ->searchPlaceholder('Име или продуктов код…')
            ->searchDebounce('300ms')
            ->searchUsing(function (Builder $query, string $search): void {
                $like = '%'.addcslashes(trim($search), '\\%_').'%';
                $query->whereRaw("astex_unaccent(lower(products.name || ' ' || products.sku)) like astex_unaccent(lower(?))", [$like]);
            })
            ->filters([
                SelectFilter::make('state')->label('Състояние на промоцията')
                    ->options(['all' => 'Всички продукти', 'active' => 'Активни', 'scheduled' => 'Планирани', 'expired' => 'Изтекли', 'none' => 'Без намаление'])
                    ->default('all')->selectablePlaceholder(false)->native(false)
                    ->query(fn (Builder $query, array $data) => ($data['value'] ?? 'all') === 'all' ? $query : $query->wherePromoStatus($data['value'], $today)),
            ])
            ->recordActions([
                Action::make('configure')->label('Настрой промоция')->icon('heroicon-o-pencil-square')
                    ->url(fn (Product $record): string => ProductResource::getUrl('edit', ['record' => $record]).'?tab=prices'),
            ])
            ->emptyStateHeading('Няма продукти.');
    }

    /** "15% · Веднага – Без краен срок", or "Основна цена 689,00 €" when there is no discount. */
    public static function detail(Product $product): string
    {
        $discount = $product->discount();

        if ($product->promo_status === 'none' || $discount->kind === null) {
            return 'Основна цена '.Money::format((int) $product->price_cents);
        }

        $value = $discount->kind === DiscountKind::Amount ? Money::format($discount->value) : PricePreview::percentText($discount->value).'%';

        return $value.' · '.($discount->startsOn ? SofiaDate::formatDate($discount->startsOn) : 'Веднага')
            .' – '.($discount->endsOn ? SofiaDate::formatDate($discount->endsOn) : 'Без краен срок');
    }
}
