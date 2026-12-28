<?php

namespace App\Filament\Resources\ProductResource\Pages;

use App\Filament\Resources\ProductResource;
use App\Filament\Support\MapsCatalogErrors;
use App\Filament\Support\OptimisticLock;
use App\Filament\Support\ProductFormState;
use App\Filament\Support\StaleRecordException;
use App\Models\Product;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\ProductWriter;
use Filament\Actions\Action;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\EditRecord;
use Filament\Support\Exceptions\Halt;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

class EditProduct extends EditRecord
{
    use MapsCatalogErrors;
    use OptimisticLock;

    protected static string $resource = ProductResource::class;

    public function getTitle(): string
    {
        return 'Редактиране на продукт';
    }

    protected function errorFieldAliases(): array
    {
        return ['price_cents' => 'price', 'discount.value' => 'discount.value_input'];
    }

    protected function getHeaderActions(): array
    {
        return [
            Action::make('duplicate')
                ->label('Дублирай')
                ->icon('heroicon-o-document-duplicate')
                ->color('gray')
                ->url(fn (): string => ProductResource::getUrl('create', ['duplicate' => $this->getRecord()->getKey()])),
            Action::make('archive')
                ->label('Архивирай')
                ->icon('heroicon-o-archive-box')
                ->color('danger')
                ->visible(fn (): bool => ! $this->getRecord()->is_archived)
                ->requiresConfirmation()
                ->modalHeading('Архивиране на продукт')
                ->modalDescription('Продуктът ще бъде скрит от витрината и от препоръчаните списъци. Данните се запазват.')
                ->modalSubmitActionLabel('Архивирай')
                ->action(function (): void {
                    app(ProductWriter::class)->archive($this->getRecord());
                    Notification::make()->title('Продуктът е архивиран.')->success()->send();
                    $this->redirect(ProductResource::getUrl('index'));
                }),
            Action::make('restore')
                ->label('Възстанови')
                ->icon('heroicon-o-arrow-uturn-left')
                ->color('gray')
                ->visible(fn (): bool => $this->getRecord()->is_archived)
                ->action(function (): void {
                    app(ProductWriter::class)->restore($this->getRecord());
                    Notification::make()->title('Продуктът е възстановен.')->success()->send();
                    $this->redirect(ProductResource::getUrl('index'));
                }),
        ];
    }

    protected function mutateFormDataBeforeFill(array $data): array
    {
        return $this->withLockToken(ProductFormState::toForm(app(ProductWriter::class)->formData($this->getRecord())));
    }

    /** @param  array<string, mixed>  $data */
    protected function handleRecordUpdate(Model $record, array $data): Model
    {
        /** @var Product $record */
        $writer = app(ProductWriter::class);

        // Anything the form did not submit (e.g. a hidden attributes section) keeps its stored value.
        $data = array_replace($writer->formData($record), ProductFormState::toWriter($data));

        try {
            $updated = $writer->update($record, $data, (string) ($this->data['lock_updated_at'] ?? ''), Auth::guard('admin')->user());
            $record->setRawAttributes($updated->getAttributes(), true);
            $record->unsetRelations();

            return $record;
        } catch (CatalogRuleException $e) {
            $this->failWith($e);
        } catch (StaleRecordException $e) {
            $e->notification()->send();

            throw new Halt;
        }
    }

    /** New rows got ids and the lock token moved: reload the form state from the database. */
    protected function afterSave(): void
    {
        $this->fillForm();
    }

    protected function getSavedNotificationTitle(): ?string
    {
        return 'Продуктът е запазен.';
    }

    protected function getRedirectUrl(): ?string
    {
        return null; // stay on the form
    }
}
