<?php

namespace App\Filament\Resources;

use App\Filament\Resources\InfoPageResource\Pages\EditInfoPage;
use App\Filament\Resources\InfoPageResource\Pages\ListInfoPages;
use App\Filament\Support\ImageUpload;
use App\Filament\Support\Nav;
use App\Models\InfoPage;
use App\Services\Content\HtmlSanitizer;
use App\Support\SofiaDate;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Html;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

/**
 * The 12 info pages (segment 06.7). Edit only: pages cannot be added or deleted (same as the demo).
 * Saving goes through InfoPageService so sanitizing, audit and the content cache stay in one place.
 */
class InfoPageResource extends Resource
{
    protected static ?string $model = InfoPage::class;

    protected static ?string $navigationLabel = 'Информационни страници';

    protected static ?string $modelLabel = 'страница';

    protected static ?string $pluralModelLabel = 'Информационни страници';

    protected static string|\UnitEnum|null $navigationGroup = Nav::GROUP_SHOP;

    protected static ?int $navigationSort = Nav::INFO_PAGES;

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-document-text';

    protected static ?string $recordTitleAttribute = 'title';

    public const HTML_HINT = 'Позволени: p, a, h3, ul, ol, li, strong, em, br, table, details, summary. Останалото се премахва при запазване. Можете да използвате {{phone}}, {{email}}, {{address}}, {{company}}, {{eik}}.';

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

    public static function form(Schema $schema): Schema
    {
        // No required()/maxLength rules here: InfoPageService validates with the demo messages.
        return $schema->components([
            TextInput::make('title')->label('Заглавие')->markAsRequired()->extraInputAttributes(['maxlength' => 120]),
            Textarea::make('lead')->label('Въведение')->markAsRequired()->rows(2)->extraInputAttributes(['maxlength' => 600]),
            Section::make('Снимка')->compact()->schema([
                ImageUpload::make('photo_path', 'info', 'Снимка')
                    ->hint('JPG, PNG, WebP, AVIF · до 15 MB · по избор'),
            ]),
            Repeater::make('sections')
                ->label('Раздели')
                ->reorderable()
                ->reorderableWithButtons()
                ->itemLabel(fn (?int $index): string => 'Раздел '.(($index ?? 0) + 1))
                ->addActionLabel('Добави раздел')
                ->deleteAction(fn ($action) => $action->label('Премахни раздела'))
                ->defaultItems(0)
                ->schema([
                    TextInput::make('heading')->label('Заглавие на раздела')->extraInputAttributes(['maxlength' => 160]),
                    Textarea::make('html')
                        ->label('Съдържание')
                        ->rows(8)
                        ->helperText(self::HTML_HINT)
                        ->live(onBlur: true)
                        ->extraInputAttributes(['maxlength' => HtmlSanitizer::MAX_LENGTH]),
                    Html::make(fn (Get $get): string => '<div class="astex-muted">Преглед:</div><div class="astex-info-preview">'
                        .app(HtmlSanitizer::class)->clean((string) $get('html')).'</div>'),
                ]),
            Toggle::make('needs_legal_review')->label('Нужен правен преглед'),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->heading('Информационни страници')
            ->defaultSort('position')
            ->paginated(false)
            ->columns([
                TextColumn::make('title')->label('Заглавие'),
                TextColumn::make('slug')->label('Адрес')->formatStateUsing(fn (string $state): string => '/info/'.$state),
                TextColumn::make('nav_group')->label('Група'),
                TextColumn::make('needs_legal_review')->label('Правен преглед')->badge()
                    ->formatStateUsing(fn (bool $state): string => $state ? 'Нужен преглед' : '')
                    ->color('warning'),
                TextColumn::make('updated_at')->label('Последна промяна')
                    ->formatStateUsing(fn ($state): string => SofiaDate::format($state)),
            ])
            ->recordUrl(null)
            ->recordActions([
                EditAction::make()->label('Редактирай')->icon('heroicon-o-pencil-square'),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => ListInfoPages::route('/'),
            'edit' => EditInfoPage::route('/{record}/edit'),
        ];
    }
}
