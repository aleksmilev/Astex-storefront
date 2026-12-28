<?php

namespace App\Filament\Resources\PackResource\Pages;

use App\Filament\Resources\PackResource;
use App\Filament\Support\MapsCatalogErrors;
use App\Filament\Support\PackFormState;
use App\Models\Pack;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\PackWriter;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/** Packs use last-write-wins (no optimistic lock), like the demo. */
class EditPack extends EditRecord
{
    use MapsCatalogErrors;

    protected static string $resource = PackResource::class;

    public function getTitle(): string
    {
        return 'Редактиране на пакет';
    }

    protected function mutateFormDataBeforeFill(array $data): array
    {
        return PackFormState::fromPack($this->getRecord());
    }

    /** @param  array<string, mixed>  $data */
    protected function handleRecordUpdate(Model $record, array $data): Model
    {
        /** @var Pack $record */
        try {
            $updated = app(PackWriter::class)->save(PackFormState::toWriter($data), $record, Auth::guard('admin')->user());
        } catch (CatalogRuleException $e) {
            $this->failWith($e);
        }

        $record->setRawAttributes($updated->getAttributes(), true);

        return $record;
    }

    protected function afterSave(): void
    {
        $this->fillForm();
    }

    protected function getSavedNotificationTitle(): ?string
    {
        return 'Пакетът е запазен.';
    }

    protected function getRedirectUrl(): ?string
    {
        return null;
    }
}
