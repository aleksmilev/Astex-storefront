<?php

namespace App\Filament\Resources;

use App\Enums\AttributeType;
use App\Enums\CategoryKind;
use App\Filament\Resources\CategoryResource\Pages\CreateCategory;
use App\Filament\Resources\CategoryResource\Pages\EditCategory;
use App\Filament\Resources\CategoryResource\Pages\ListCategories;
use App\Filament\Resources\CategoryResource\RelationManagers\ProductsRelationManager;
use App\Filament\Support\ImageUpload;
use App\Filament\Support\Nav;
use App\Models\Category;
use App\Models\CategoryGroup;
use App\Services\Catalog\CategoryWriter;
use Filament\Actions\Action;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Checkbox;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Columns\ViewColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** Categories (segment 04.6): ordered list, editor with attributes and complements, archive. Never deleted. */
class CategoryResource extends Resource
{
    protected static ?string $model = Category::class;

    protected static ?string $navigationLabel = 'Категории';

    protected static ?string $modelLabel = 'категория';

    protected static ?string $pluralModelLabel = 'Категории';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::CATEGORIES;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-squares-2x2';

    protected static ?string $recordTitleAttribute = 'name';

    /** Storefront icon names (web `ICONS`) that make sense for a category, with Bulgarian labels. */
    public const ICONS = [
        'laptop' => 'Лаптоп', 'desktop' => 'Настолен компютър', 'monitor' => 'Монитор', 'printer' => 'Принтер',
        'peripherals' => 'Периферия', 'server' => 'Сървър', 'network' => 'Мрежа', 'ups' => 'UPS',
        'software' => 'Софтуер', 'security' => 'Сигурност', 'web' => 'Уеб', 'services' => 'Услуги',
        'tools' => 'Инструменти', 'support' => 'Поддръжка',
    ];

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
        $isListing = fn (Get $get): bool => $get('kind') === CategoryKind::Listing->value;

        return $schema->components([
            Grid::make(2)->schema([
                TextInput::make('name')->label('Име на категорията')->markAsRequired()
                    ->helperText('Името е част от адреса на категорията във витрината.')
                    ->extraInputAttributes(['maxlength' => 100]),
                Select::make('category_group_id')->label('Група в менюто')->markAsRequired()->native(false)
                    ->options(fn (): array => CategoryGroup::ordered()->pluck('name', 'id')->all()),
            ]),
            Radio::make('kind')->label('Вид')->inline()->live()
                ->options(collect(CategoryKind::cases())->mapWithKeys(fn (CategoryKind $k) => [$k->value => $k->label()])->all()),
            TextInput::make('page_path')->label('Адрес на страницата')->markAsRequired()
                ->placeholder('/info/uslugi-i-poddrazhka')
                ->visible(fn (Get $get): bool => $get('kind') === CategoryKind::Page->value),
            Textarea::make('description')->label('Описание')->rows(3)
                ->helperText('Показва се като въведение на страницата на категорията и в търсачките.')
                ->extraInputAttributes(['maxlength' => 1200]),
            Section::make('Изображение (по избор)')->compact()->schema([
                ImageUpload::make('image_path', 'categories', 'Изображение'),
                TextInput::make('image_alt')->label('Алтернативен текст')->helperText(ImageUpload::ALT_HINT)
                    ->extraInputAttributes(['maxlength' => 250]),
            ]),
            Select::make('icon')->label('Икона')->native(false)->options(self::ICONS),
            Grid::make(2)->schema([
                TextInput::make('meta_title')->label('SEO заглавие')->extraInputAttributes(['maxlength' => 160]),
                TextInput::make('meta_description')->label('SEO описание')->extraInputAttributes(['maxlength' => 300]),
            ]),
            Section::make('Атрибути')->visible($isListing)->schema([
                Repeater::make('attributes')
                    ->hiddenLabel()
                    ->reorderable()
                    ->addActionLabel('Добави атрибут')
                    ->itemLabel(fn (array $state): ?string => $state['label'] ?? null)
                    ->defaultItems(0)
                    ->schema([
                        Hidden::make('id'),
                        Grid::make(3)->schema([
                            TextInput::make('label')->label('Име')->extraInputAttributes(['maxlength' => 60])
                                ->live(onBlur: true)
                                ->afterStateUpdated(function (Get $get, Set $set, ?string $state): void {
                                    if (blank($get('id')) && blank($get('key')) && filled($state)) {
                                        $set('key', app(CategoryWriter::class)->suggestKey($state));
                                    }
                                }),
                            TextInput::make('key')->label('Ключ')
                                ->helperText('Задава се при създаване и не се променя.')
                                ->disabled(fn (Get $get): bool => filled($get('id')))
                                ->dehydrated()
                                ->extraInputAttributes(['maxlength' => 40]),
                            Select::make('type')->label('Тип')->native(false)
                                ->options(collect(AttributeType::cases())->mapWithKeys(fn (AttributeType $t) => [$t->value => $t->label()])->all()),
                        ]),
                        Grid::make(3)->schema([
                            TextInput::make('unit')->label('Мерна единица')->extraInputAttributes(['maxlength' => 20]),
                            TextInput::make('spec_group')->label('Група в спецификацията')->extraInputAttributes(['maxlength' => 60]),
                            Checkbox::make('is_filterable')->label('Филтър в каталога')->inline(false),
                        ]),
                    ]),
            ]),
            Section::make('Подходящи допълнения')->visible($isListing)->schema([
                Repeater::make('complements')
                    ->hiddenLabel()
                    ->reorderable()
                    ->maxItems(5)
                    ->validationMessages(['max' => 'Допустими са най-много 5 допълнения.'])
                    ->addActionLabel('Добави допълнение')
                    ->defaultItems(0)
                    ->simple(
                        Select::make('complement')->native(false)->placeholder('Изберете категория')
                            ->options(fn (?Category $record): array => Category::query()->active()->listing()->ordered()
                                ->when($record, fn (Builder $q) => $q->where('categories.id', '!=', $record->id))
                                ->pluck('categories.name', 'categories.id')->all()),
                    ),
            ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn (Builder $query) => $query->ordered()->with(['group', 'products' => fn ($q) => $q->where('is_archived', false)->with('images')])
                ->withCount(['products as active_products_count' => fn ($q) => $q->where('is_archived', false)]))
            ->heading('Категории')
            ->description('Подредбата определя менюто и списъка с категории. Категориите са групирани в менюто „Каталог“ по групи.')
            ->reorderable('position')
            ->defaultSort(null)
            ->columns([
                ViewColumn::make('thumb')->label('')->view('filament.tables.category-thumb'),
                TextColumn::make('name')->label('Категория')
                    ->description(fn (Category $record): string => static::subline($record)),
                TextColumn::make('is_archived')->label('')->badge()
                    ->formatStateUsing(fn (bool $state): string => $state ? 'Архивирана' : 'Активна')
                    ->color(fn (bool $state): string => $state ? 'gray' : 'success'),
            ])
            ->recordUrl(null)
            ->recordActions([
                EditAction::make()->label('Редактирай')->icon('heroicon-o-pencil-square'),
                Action::make('archive')->label('Архивирай')->icon('heroicon-o-archive-box')->color('danger')
                    ->visible(fn (Category $record): bool => ! $record->is_archived)
                    ->requiresConfirmation()
                    ->modalHeading('Архивиране на категория')
                    ->modalDescription('Категорията и нейните продукти ще бъдат скрити от менюто и витрината. Данните се запазват.')
                    ->modalSubmitActionLabel('Архивирай')
                    ->action(fn (Category $record) => static::setArchived($record, true)),
                Action::make('restore')->label('Възстанови')->icon('heroicon-o-arrow-uturn-left')->color('gray')
                    ->visible(fn (Category $record): bool => $record->is_archived)
                    ->action(fn (Category $record) => static::setArchived($record, false)),
            ])
            ->emptyStateHeading('Няма категории.');
    }

    /** "/katalog/laptopi · 12 активни продукта · Компютри и периферия" */
    public static function subline(Category $category): string
    {
        $parts = [$category->link()];

        if ($category->kind === CategoryKind::Listing) {
            $n = (int) ($category->active_products_count ?? 0);
            $parts[] = $n.($n === 1 ? ' активен продукт' : ' активни продукта');
        }

        $parts[] = $category->group->name;

        return implode(' · ', $parts);
    }

    private static function setArchived(Category $category, bool $archive): void
    {
        $writer = app(CategoryWriter::class);
        $archive ? $writer->archive($category) : $writer->restore($category);

        Notification::make()->title($archive ? 'Категорията е архивирана.' : 'Категорията е възстановена.')->success()->send();
    }

    public static function getRelations(): array
    {
        return [ProductsRelationManager::class];
    }

    public static function getPages(): array
    {
        return [
            'index' => ListCategories::route('/'),
            'create' => CreateCategory::route('/create'),
            'edit' => EditCategory::route('/{record}/edit'),
        ];
    }
}
