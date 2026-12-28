<?php

namespace App\Filament\Resources;

use App\Filament\Resources\PackResource\Pages\CreatePack;
use App\Filament\Resources\PackResource\Pages\EditPack;
use App\Filament\Resources\PackResource\Pages\ListPacks;
use App\Filament\Support\ImageUpload;
use App\Filament\Support\Nav;
use App\Models\Pack;
use App\Services\Catalog\PackWriter;
use Filament\Actions\Action;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Columns\ViewColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/** Ready office packs (segment 04.8): ordered list, editor, duplicate, hide/show. Never deleted. */
class PackResource extends Resource
{
    protected static ?string $model = Pack::class;

    protected static ?string $navigationLabel = 'Пакети';

    protected static ?string $modelLabel = 'пакет';

    protected static ?string $pluralModelLabel = 'Пакети';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::PACKS;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-archive-box';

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
            Grid::make(3)->schema([
                TextInput::make('name')->label('Име (за админ панела)')->markAsRequired()->extraInputAttributes(['maxlength' => 100]),
                TextInput::make('title')->label('Заглавие в картата')->markAsRequired()->extraInputAttributes(['maxlength' => 40]),
                TextInput::make('seats')->label('Работни места')->markAsRequired()->placeholder('до 5 работни места')->extraInputAttributes(['maxlength' => 60]),
            ]),
            Section::make('Снимка')->compact()->schema([
                ImageUpload::make('image_path', 'packs', 'Снимка')
                    ->hint('JPG, PNG, WebP, AVIF · до 15 MB · без снимка се използва стандартната'),
                TextInput::make('image_alt')->label('Алтернативен текст')->helperText(ImageUpload::ALT_HINT)->extraInputAttributes(['maxlength' => 250]),
            ]),
            Section::make('Какво включва')->schema([
                Repeater::make('items')
                    ->hiddenLabel()
                    ->reorderable()
                    ->maxItems(12)
                    ->validationMessages(['max' => 'Допустими са най-много 12 точки.'])
                    ->itemLabel(fn (?int $index): string => 'Точка '.(($index ?? 0) + 1))
                    ->addActionLabel('Добави точка')
                    ->defaultItems(1)
                    ->schema([TextInput::make('text')->hiddenLabel()->extraInputAttributes(['maxlength' => 160])]),
            ]),
            Grid::make(2)->schema([
                TextInput::make('note')->label('Бележка под списъка')->extraInputAttributes(['maxlength' => 120]),
                TextInput::make('cta_label')->label('Текст на бутона')->extraInputAttributes(['maxlength' => 60]),
            ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn (Builder $query) => $query->ordered())
            ->heading('Готови пакети')
            ->reorderable('position')
            ->defaultSort(null)
            ->columns([
                ViewColumn::make('thumb')->label('')->view('filament.tables.pack-thumb'),
                TextColumn::make('name')->label('Пакет')
                    ->description(fn (Pack $record): string => $record->seats.' · '.count($record->items ?? []).(count($record->items ?? []) === 1 ? ' точка' : ' точки')),
                TextColumn::make('is_hidden')->label('')->badge()
                    ->formatStateUsing(fn (bool $state): string => $state ? 'Скрит' : 'Видим')
                    ->color(fn (bool $state): string => $state ? 'gray' : 'success'),
            ])
            ->recordUrl(null)
            ->recordActions([
                EditAction::make()->label('Редактирай')->icon('heroicon-o-pencil-square'),
                Action::make('duplicate')->label('Дублирай')->icon('heroicon-o-document-duplicate')->color('gray')
                    ->url(fn (Pack $record): string => static::getUrl('create').'?duplicate='.$record->getKey()),
                Action::make('hide')->label('Скрий')->icon('heroicon-o-eye-slash')->color('gray')
                    ->visible(fn (Pack $record): bool => ! $record->is_hidden)
                    ->action(fn (Pack $record) => static::setHidden($record, true)),
                Action::make('show')->label('Покажи')->icon('heroicon-o-eye')->color('gray')
                    ->visible(fn (Pack $record): bool => $record->is_hidden)
                    ->action(fn (Pack $record) => static::setHidden($record, false)),
            ])
            ->emptyStateHeading('Няма пакети.');
    }

    private static function setHidden(Pack $pack, bool $hidden): void
    {
        app(PackWriter::class)->setHidden($pack, $hidden, Auth::guard('admin')->user());

        Notification::make()->title($hidden ? 'Пакетът е скрит.' : 'Пакетът е видим.')->success()->send();
    }

    public static function getPages(): array
    {
        return [
            'index' => ListPacks::route('/'),
            'create' => CreatePack::route('/create'),
            'edit' => EditPack::route('/{record}/edit'),
        ];
    }
}
