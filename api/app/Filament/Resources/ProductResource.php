<?php

namespace App\Filament\Resources;

use App\Enums\DiscountDisplay;
use App\Enums\DiscountKind;
use App\Filament\Resources\ProductResource\Pages\CreateProduct;
use App\Filament\Resources\ProductResource\Pages\EditProduct;
use App\Filament\Resources\ProductResource\Pages\ListProducts;
use App\Filament\Support\Nav;
use App\Filament\Support\PricePreview;
use App\Filament\Support\ProductAttributeFields;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Rules\AllowedImage;
use App\Services\Catalog\ProductValidator;
use App\Services\Catalog\ProductWriter;
use App\Services\Media\ImageStorage;
use Filament\Actions\Action;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DatePicker;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Forms\Components\ToggleButtons;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Components\View;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Columns\ViewColumn;
use Filament\Tables\Enums\FiltersLayout;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;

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
        return $schema->components([
            Tabs::make('product')
                ->persistTabInQueryString('tab')
                ->columnSpanFull()
                ->tabs([
                    Tab::make('Основни данни')->key('basic')->schema(static::basicTab()),
                    Tab::make('Изображения')->key('images')->schema(static::imagesTab()),
                    Tab::make('Цени')->key('prices')->schema(static::pricesTab()),
                    Tab::make('Опции')->key('options')->schema(static::optionsTab()),
                    Tab::make('Характеристики')->key('specs')->schema(static::specsTab()),
                ]),
            Hidden::make('lock_updated_at')->dehydrated(false), // see OptimisticLock
        ]);
    }

    /** @return list<Component> */
    private static function basicTab(): array
    {
        // Required/length rules are enforced by ProductValidator (demo wording), not by Filament rules.
        return [
            TextInput::make('name')->label('Име на продукта')->markAsRequired()->extraInputAttributes(['maxlength' => 220]),
            TextInput::make('sku')
                ->label('Код / SKU')
                ->markAsRequired()
                ->extraInputAttributes(['maxlength' => 80])
                ->disabled(fn (?Product $record): bool => $record !== null)
                ->dehydrated()
                ->helperText(fn (?Product $record): ?string => $record ? 'Кодът на съществуващ продукт не се променя.' : null),
            TextInput::make('brand')
                ->label('Марка')
                ->markAsRequired()
                ->extraInputAttributes(['maxlength' => 60])
                ->datalist(fn (): array => Brand::query()->orderBy('name')->pluck('name')->all()),
            Select::make('category_id')
                ->label('Основна категория')
                ->live()
                ->afterStateUpdated(function (Get $get, $state): void {
                    $foreign = ProductAttributeFields::filledKeysOutside((int) $state, $get('attribute_values') ?? []);

                    if ($foreign !== []) {
                        Notification::make()->title('Атрибутите, които не принадлежат на новата категория, ще бъдат премахнати.')->warning()->send();
                    }
                })
                ->markAsRequired()
                ->searchable()
                ->native(false)
                ->options(fn (): array => Category::query()->listing()->ordered()->get()
                    ->mapWithKeys(fn (Category $c) => [$c->id => $c->name.($c->is_archived ? ' (архив)' : '')])->all()),
            ToggleButtons::make('in_stock')->label('Наличност')->boolean('В наличност', 'По заявка')->inline(),
            TextInput::make('warranty')->label('Гаранция')->extraInputAttributes(['maxlength' => 60]),
            Textarea::make('description')->label('Пълно описание')->markAsRequired()->rows(10)->extraInputAttributes(['maxlength' => 12000]),
        ];
    }

    /** @return list<Component> */
    private static function pricesTab(): array
    {
        $live = fn (Get $get): array => PricePreview::build($get('price'), $get('discount') ?? []);

        return [
            View::make('filament.products.hint')->viewData(['text' => 'Цените се въвеждат без ДДС. Намалението се прилага върху основната цена.']),
            TextInput::make('price')
                ->label('Цена без ДДС (€)')
                ->inputMode('decimal')
                ->markAsRequired()
                ->live(onBlur: true)
                ->maxWidth('xs'),
            View::make('filament.products.price-preview')->viewData(fn (Get $get): array => ['preview' => $live($get)]),
            Section::make('Отстъпки за количество (автоматични)')
                ->compact()
                ->schema([View::make('filament.products.tier-table')->viewData(fn (): array => ['tiers' => array_reverse(config('shop.quantity_tiers'))])]),
            Toggle::make('discount.on')->label('Настроено намаление')->live(),
            Group::make([
                Radio::make('discount.kind')
                    ->label('Начин на изчисляване')
                    ->options(['percent' => DiscountKind::Percent->label(), 'amount' => DiscountKind::Amount->label()])
                    ->inline()
                    ->live()
                    ->afterStateUpdated(fn (Set $set) => $set('discount.value_input', '')),
                TextInput::make('discount.value_input')
                    ->label('Стойност на намалението')
                    ->inputMode('decimal')
                    ->live(onBlur: true)
                    ->maxWidth('xs'),
                Radio::make('discount.display')
                    ->label('Показване на етикета')
                    ->options(['percent' => DiscountDisplay::Percent->label(), 'amount' => DiscountDisplay::Amount->label()])
                    ->inline()
                    ->live(),
                DatePicker::make('discount.starts_on')
                    ->label('Начална дата')
                    ->helperText('Празно = веднага')
                    ->native(false)->displayFormat('d.m.Y')->format('Y-m-d')
                    ->live(),
                DatePicker::make('discount.ends_on')
                    ->label('Крайна дата')
                    ->helperText('Празно = без крайна дата')
                    ->native(false)->displayFormat('d.m.Y')->format('Y-m-d')
                    ->live(),
            ])
                ->visible(fn (Get $get): bool => (bool) $get('discount.on'))
                ->dehydratedWhenHidden(),
        ];
    }

    /** @return list<Component> */
    private static function optionsTab(): array
    {
        return [
            View::make('filament.products.hint')->viewData(['text' => 'Опциите се показват на страницата на продукта и се добавят към цената преди отстъпката за количество. Първият избор е по подразбиране.']),
            Repeater::make('options')
                ->hiddenLabel()
                ->reorderable()
                ->maxItems(ProductValidator::MAX_OPTION_GROUPS)
                ->validationMessages(['max' => 'Допустими са най-много 6 групи опции.'])
                ->addActionLabel('Добави група')
                ->itemLabel(fn (?int $index): string => 'Група '.(($index ?? 0) + 1))
                ->deleteAction(fn (Action $action) => $action->requiresConfirmation()
                    ->modalHeading('Премахване на група')
                    ->modalDescription('Групата опции ще бъде премахната от продукта.')
                    ->modalSubmitActionLabel('Премахни'))
                ->defaultItems(0)
                ->schema([
                    Hidden::make('id'),
                    TextInput::make('label')->label('Име на групата')->extraInputAttributes(['maxlength' => 60]),
                    Repeater::make('choices')
                        ->hiddenLabel()
                        ->reorderable()
                        ->minItems(1)
                        ->maxItems(ProductValidator::MAX_CHOICES)
                        ->validationMessages([
                            'min' => 'Всяка група опции трябва да има поне един избор.',
                            'max' => 'Допустими са най-много 10 избора в група.',
                        ])
                        ->addActionLabel('Добави избор')
                        ->itemLabel(fn (?int $index): string => $index === 0 ? 'Избор (по подразбиране)' : 'Избор')
                        ->defaultItems(1)
                        ->grid(1)
                        ->schema([
                            Hidden::make('id'),
                            Grid::make(2)->schema([
                                TextInput::make('label')->label('Избор')->extraInputAttributes(['maxlength' => 60]),
                                TextInput::make('extra')->label('Доплащане без ДДС (€)')->inputMode('decimal')->default('0,00'),
                            ]),
                        ]),
                ]),
        ];
    }

    /** @return list<Component> */
    private static function specsTab(): array
    {
        return [
            View::make('filament.products.hint')->viewData(['text' => 'Редовете стават списък с характеристики на страницата на продукта и кратко описание в картата.']),
            Repeater::make('spec_lines')
                ->hiddenLabel()
                ->reorderable()
                ->maxItems(ProductValidator::MAX_SPECS)
                ->validationMessages(['max' => 'Допустими са най-много 60 характеристики.'])
                ->addActionLabel('Добави характеристика')
                ->defaultItems(0)
                ->simple(TextInput::make('line')->placeholder('Характеристика')->extraInputAttributes(['maxlength' => 400, 'aria-label' => 'Характеристика'])),
            Section::make('Атрибути на категорията')
                ->schema(fn (Get $get): array => ProductAttributeFields::for((int) $get('category_id')))
                ->visible(fn (Get $get): bool => ProductAttributeFields::definitions((int) $get('category_id'))->isNotEmpty()),
        ];
    }

    /** @return list<Component> */
    private static function imagesTab(): array
    {
        return [
            Repeater::make('images')
                ->label('Изображения')
                ->hiddenLabel()
                ->helperText('Първото изображение е основно и се показва в картата на продукта.')
                ->reorderable()
                ->maxItems(ProductValidator::MAX_IMAGES)
                ->validationMessages(['max' => 'Допустими са най-много 12 изображения.'])
                ->addActionLabel('Добави изображение')
                ->itemLabel(fn (?int $index): string => $index === 0 ? 'Основно изображение' : 'Изображение '.(($index ?? 0) + 1))
                ->defaultItems(0)
                ->schema([
                    Hidden::make('id'),
                    Hidden::make('width'),
                    Hidden::make('height'),
                    Hidden::make('variants'),
                    FileUpload::make('path')
                        ->label('Изображение')
                        ->disk(config('media.disk'))
                        ->fetchFileInformation(false)
                        ->acceptedFileTypes(array_keys(config('media.allowed')))
                        ->maxSize((int) (config('media.max_bytes') / 1024))
                        ->rule(new AllowedImage)
                        ->validationMessages(['mimetypes' => AllowedImage::TYPES_MESSAGE, 'max' => AllowedImage::SIZE_MESSAGE])
                        ->placeholder('Изберете или плъзнете изображение')
                        ->hint('JPG, PNG, WebP, AVIF · до 15 MB')
                        ->uploadingMessage('Изчакайте обработката на изображението.')
                        ->saveUploadedFileUsing(fn (TemporaryUploadedFile $file): string => app(ImageStorage::class)->store($file, 'products')->path)
                        ->afterStateUpdated(function (Get $get, $state): void {
                            // FilePond has no confirm step: tell the admin when a stored image is being swapped.
                            if (filled($get('id')) && $state instanceof TemporaryUploadedFile) {
                                Notification::make()->title('Замяна на изображение')
                                    ->body('Новото изображение ще замени текущото при запазване на промените.')
                                    ->warning()->send();
                            }
                        }),
                    TextInput::make('alt')
                        ->label('Алтернативен текст')
                        ->helperText('Кратко описание за потребители на екранен четец.')
                        ->extraInputAttributes(['maxlength' => 250]),
                ]),
        ];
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
