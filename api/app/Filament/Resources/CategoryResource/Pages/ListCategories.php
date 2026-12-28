<?php

namespace App\Filament\Resources\CategoryResource\Pages;

use App\Filament\Resources\CategoryResource;
use App\Models\CategoryGroup;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\CategoryGroupWriter;
use App\Services\Catalog\CategoryWriter;
use Filament\Actions\Action;
use Filament\Actions\CreateAction;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\ListRecords;
use Illuminate\Support\Facades\Auth;

class ListCategories extends ListRecords
{
    protected static string $resource = CategoryResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Action::make('groups')
                ->label('Групи в менюто')
                ->icon('heroicon-o-bars-3')
                ->color('gray')
                ->modalHeading('Групи в менюто')
                ->modalSubmitActionLabel('Запази групите')
                ->fillForm(fn (): array => ['groups' => CategoryGroup::ordered()->get(['id', 'name'])->toArray()])
                ->schema([
                    Repeater::make('groups')
                        ->hiddenLabel()
                        ->addable(false)
                        ->deletable(false)
                        ->reorderable()
                        ->itemLabel(fn (?int $index): string => 'Група '.(($index ?? 0) + 1))
                        ->schema([
                            Hidden::make('id'),
                            TextInput::make('name')->label('Име')->extraInputAttributes(['maxlength' => 60]),
                        ]),
                ])
                ->action(function (array $data): void {
                    try {
                        app(CategoryGroupWriter::class)->saveAll(array_values($data['groups']), Auth::guard('admin')->user());
                    } catch (CatalogRuleException $e) {
                        Notification::make()->title($e->getMessage())->danger()->send();

                        return;
                    }

                    Notification::make()->title('Групите са запазени.')->success()->send();
                }),
            CreateAction::make()->label('Нова категория')->icon('heroicon-o-plus'),
        ];
    }

    /** Drag-and-drop ordering goes through CategoryWriter (one global order, one audit entry). */
    public function reorderTable(array $order, int|string|null $draggedRecordKey = null): void
    {
        app(CategoryWriter::class)->reorder($order, Auth::guard('admin')->user());

        Notification::make()->title('Подредбата е запазена.')->success()->send();
    }
}
