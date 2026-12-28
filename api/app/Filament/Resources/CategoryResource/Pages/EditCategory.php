<?php

namespace App\Filament\Resources\CategoryResource\Pages;

use App\Filament\Resources\CategoryResource;
use App\Filament\Support\CategoryFormState;
use App\Filament\Support\MapsCatalogErrors;
use App\Models\Category;
use App\Models\Product;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\CategoryWriter;
use Filament\Actions\Action;
use Filament\Forms\Components\CheckboxList;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\EditRecord;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Components\View;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/** Categories use last-write-wins (no optimistic lock), like the demo. */
class EditCategory extends EditRecord
{
    use MapsCatalogErrors;

    protected static string $resource = CategoryResource::class;

    public function getTitle(): string
    {
        return 'Редактиране на категория';
    }

    protected function getHeaderActions(): array
    {
        return [
            Action::make('moveProducts')
                ->label('Продукти в категорията')
                ->icon('heroicon-o-arrows-right-left')
                ->color('gray')
                ->visible(fn (): bool => $this->getRecord()->kind->value === 'listing')
                ->modalHeading('Продукти в категорията')
                ->modalSubmitActionLabel('Премести избраните')
                ->schema([
                    View::make('filament.products.hint')->viewData(['text' => 'Всеки продукт е в точно една категория: избраните тук продукти се преместват. Продукт на тази категория се премества, като го изберете в друга категория.']),
                    CheckboxList::make('products')
                        ->hiddenLabel()
                        ->searchable()
                        ->searchPrompt('Търсене по продукт или код…')
                        ->live()
                        ->options(fn (): array => $this->movableProducts()),
                    View::make('filament.products.hint')->viewData(fn (Get $get): array => ['text' => count($get('products') ?? []).' избрани']),
                ])
                ->action(function (array $data): void {
                    try {
                        $moved = app(CategoryWriter::class)->moveProducts($this->getRecord(), $data['products'] ?? [], Auth::guard('admin')->user());
                    } catch (CatalogRuleException $e) {
                        Notification::make()->title($e->getMessage())->danger()->send();

                        return;
                    }

                    Notification::make()->title($moved === 0 ? 'Няма преместени продукти.' : 'Категорията е запазена.')->success()->send();
                }),
            Action::make('archive')->label('Архивирай')->icon('heroicon-o-archive-box')->color('danger')
                ->visible(fn (): bool => ! $this->getRecord()->is_archived)
                ->requiresConfirmation()
                ->modalHeading('Архивиране на категория')
                ->modalDescription('Категорията и нейните продукти ще бъдат скрити от менюто и витрината. Данните се запазват.')
                ->modalSubmitActionLabel('Архивирай')
                ->action(function (): void {
                    app(CategoryWriter::class)->archive($this->getRecord(), Auth::guard('admin')->user());
                    Notification::make()->title('Категорията е архивирана.')->success()->send();
                    $this->redirect(CategoryResource::getUrl('index'));
                }),
            Action::make('restore')->label('Възстанови')->icon('heroicon-o-arrow-uturn-left')->color('gray')
                ->visible(fn (): bool => $this->getRecord()->is_archived)
                ->action(function (): void {
                    app(CategoryWriter::class)->restore($this->getRecord(), Auth::guard('admin')->user());
                    Notification::make()->title('Категорията е възстановена.')->success()->send();
                    $this->redirect(CategoryResource::getUrl('index'));
                }),
        ];
    }

    /** @return array<int, string> Products of other categories, labelled with where they move from. */
    private function movableProducts(): array
    {
        return Product::query()->with('category')
            ->where('category_id', '!=', $this->getRecord()->getKey())
            ->orderBy('name')->limit(1000)->get()
            ->mapWithKeys(fn (Product $p) => [$p->id => "{$p->name} · {$p->sku} · Преместване от „{$p->category->name}“"])
            ->all();
    }

    protected function mutateFormDataBeforeFill(array $data): array
    {
        return CategoryFormState::toForm($this->getRecord()->loadMissing(['attributeDefinitions', 'complements']));
    }

    /** @param  array<string, mixed>  $data */
    protected function handleRecordUpdate(Model $record, array $data): Model
    {
        /** @var Category $record */
        try {
            $updated = app(CategoryWriter::class)->save(CategoryFormState::toWriter($data), $record, Auth::guard('admin')->user());
        } catch (CatalogRuleException $e) {
            $this->failWith($e);
        }

        $record->setRawAttributes($updated->getAttributes(), true);
        $record->unsetRelations();

        return $record;
    }

    protected function afterSave(): void
    {
        $this->fillForm();
    }

    protected function getSavedNotificationTitle(): ?string
    {
        return 'Категорията е запазена.';
    }

    protected function getRedirectUrl(): ?string
    {
        return null;
    }
}
