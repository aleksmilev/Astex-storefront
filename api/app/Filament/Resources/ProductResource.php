<?php

namespace App\Filament\Resources;

use App\Filament\Resources\ProductResource\Pages\CreateProduct;
use App\Filament\Resources\ProductResource\Pages\EditProduct;
use App\Filament\Resources\ProductResource\Pages\ListProducts;
use App\Filament\Support\Nav;
use App\Models\Product;
use App\Services\Catalog\ProductWriter;
use Filament\Actions\Action;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Select;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Columns\ViewColumn;
use Filament\Tables\Enums\FiltersLayout;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** The product list (segment 04.2) and, from 04.3, the five-tab editor. Never deletes: products are archived. */
class ProductResource extends Resource
{
    protected static ?string $model = Product::class;

    protected static ?string $navigationLabel = 'Продукти';

    protected static ?string $modelLabel = 'продукт';

    protected static ?string $pluralModelLabel = 'Продукти';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::PRODUCTS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-computer-desktop';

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
        return $schema->components([]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn (Builder $query) => $query->with(['brand', 'category', 'images', 'optionGroups.choices']))
            ->heading('Продукти')
            ->description(fn ($livewire): string => static::counter($livewire->getFilteredTableQuery()->count()))
            ->columns([
                ViewColumn::make('thumb')->label('')->view('filament.tables.product-thumb'),
                TextColumn::make('name')
                    ->label('Продукт')
                    ->searchable() // shows the search box; matching is done by searchUsing() below
                    ->description(fn (Product $record): string => "{$record->sku} · {$record->category->name} · {$record->brand->name}")
                    ->wrap(),
                ViewColumn::make('price')->label('Цена')->view('filament.tables.product-price'),
                ViewColumn::make('chips')->label('')->view('filament.tables.product-chips'),
            ])
            ->searchPlaceholder('Име или продуктов код…')
            ->searchDebounce('300ms')
            ->searchUsing(function (Builder $query, string $search): void {
                $like = '%'.addcslashes(trim($search), '\\%_').'%';
                $query->whereRaw("astex_unaccent(lower(products.name || ' ' || products.sku)) like astex_unaccent(lower(?))", [$like]);
            })
            ->filters([
                SelectFilter::make('state')
                    ->label('Състояние')
                    ->options(['active' => 'Активни', 'archived' => 'Архивирани', 'all' => 'Всички'])
                    ->default('active')
                    ->selectablePlaceholder(false)
                    ->native(false)
                    ->query(fn (Builder $query, array $data) => match ($data['value'] ?? 'active') {
                        'archived' => $query->where('products.is_archived', true),
                        'all' => $query,
                        default => $query->where('products.is_archived', false),
                    }),
                Filter::make('sort')
                    ->schema([
                        Select::make('by')
                            ->label('Подреди по')
                            ->options(['name' => 'Име', 'sku' => 'Код', 'price' => 'Цена', 'changed' => 'Последно променени'])
                            ->default('name')
                            ->selectablePlaceholder(false)
                            ->native(false),
                    ])
                    // baseQuery, not query: filter callbacks run inside a nested where(), which drops ordering.
                    ->baseQuery(fn (Builder $query, array $data) => match ($data['by'] ?? 'name') {
                        'sku' => $query->orderBy('products.sku')->orderBy('products.id'),
                        'price' => $query->orderBySellingPrice()->orderBy('products.name'),
                        'changed' => $query->orderByDesc('products.updated_at')->orderBy('products.id'),
                        default => $query->orderBy('products.name')->orderBy('products.id'),
                    }),
            ])
            ->filtersLayout(FiltersLayout::AboveContent)
            ->defaultSort(null)
            ->recordUrl(null)
            ->recordActions([
                EditAction::make()->label('Редактирай')->icon('heroicon-o-pencil-square'),
                Action::make('duplicate')
                    ->label('Дублирай')
                    ->icon('heroicon-o-document-duplicate')
                    ->color('gray')
                    ->url(fn (Product $record): string => static::getUrl('create', ['duplicate' => $record->getKey()])),
                Action::make('archive')
                    ->label('Архивирай')
                    ->icon('heroicon-o-archive-box')
                    ->color('danger')
                    ->visible(fn (Product $record): bool => ! $record->is_archived)
                    ->requiresConfirmation()
                    ->modalHeading('Архивиране на продукт')
                    ->modalDescription('Продуктът ще бъде скрит от витрината и от препоръчаните списъци. Данните се запазват.')
                    ->modalSubmitActionLabel('Архивирай')
                    ->action(fn (Product $record) => static::archive($record, true)),
                Action::make('restore')
                    ->label('Възстанови')
                    ->icon('heroicon-o-arrow-uturn-left')
                    ->color('gray')
                    ->visible(fn (Product $record): bool => $record->is_archived)
                    ->action(fn (Product $record) => static::archive($record, false)),
            ])
            ->emptyStateHeading('Няма продукти.')
            ->emptyStateDescription('Променете търсенето или филтъра.')
            ->emptyStateIcon('heroicon-o-computer-desktop');
    }

    /** "1 продукт" / "N продукта", as in the demo. */
    public static function counter(int $count): string
    {
        return $count.($count === 1 ? ' продукт' : ' продукта');
    }

    private static function archive(Product $record, bool $archive): void
    {
        $writer = app(ProductWriter::class);
        $archive ? $writer->archive($record) : $writer->restore($record);

        Notification::make()->title($archive ? 'Продуктът е архивиран.' : 'Продуктът е възстановен.')->success()->send();
    }

    public static function getPages(): array
    {
        return [
            'index' => ListProducts::route('/'),
            'create' => CreateProduct::route('/create'),
            'edit' => EditProduct::route('/{record}/edit'),
        ];
    }
}
