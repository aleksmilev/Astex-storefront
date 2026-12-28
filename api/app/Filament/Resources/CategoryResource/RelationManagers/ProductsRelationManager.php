<?php

namespace App\Filament\Resources\CategoryResource\RelationManagers;

use App\Enums\CategoryKind;
use App\Filament\Resources\ProductResource;
use App\Models\Product;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

/** The products already in the category: read-only, with links to their editor. */
class ProductsRelationManager extends RelationManager
{
    protected static string $relationship = 'products';

    protected static ?string $title = 'Продукти';

    public static function canViewForRecord(Model $ownerRecord, string $pageClass): bool
    {
        return $ownerRecord->kind === CategoryKind::Listing;
    }

    public function isReadOnly(): bool
    {
        return true;
    }

    public function table(Table $table): Table
    {
        return $table
            ->heading('Продукти в категорията')
            ->columns([
                TextColumn::make('name')->label('Продукт')->description(fn (Product $record): string => $record->sku)
                    ->url(fn (Product $record): string => ProductResource::getUrl('edit', ['record' => $record]))
                    ->searchable(),
                TextColumn::make('is_archived')->label('')->badge()
                    ->formatStateUsing(fn (bool $state): string => $state ? 'Архивиран' : 'Активен')
                    ->color(fn (bool $state): string => $state ? 'gray' : 'success'),
            ])
            ->defaultSort('name')
            ->emptyStateHeading('Няма продукти.');
    }
}
