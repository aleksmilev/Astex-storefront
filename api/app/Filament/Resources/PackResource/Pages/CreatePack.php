<?php

namespace App\Filament\Resources\PackResource\Pages;

use App\Filament\Resources\PackResource;
use App\Filament\Support\MapsCatalogErrors;
use App\Filament\Support\PackFormState;
use App\Models\Pack;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\PackWriter;
use Filament\Resources\Pages\CreateRecord;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/** "Нов пакет", and "Дублиране на пакет" when opened with `?duplicate={id}` (nothing is saved until the admin saves). */
class CreatePack extends CreateRecord
{
    use MapsCatalogErrors;

    protected static string $resource = PackResource::class;

    /** A Livewire property, because later requests no longer carry the query string. */
    public ?int $duplicateOf = null;

    public function mount(): void
    {
        $id = request()->query('duplicate');
        $this->duplicateOf = is_numeric($id) ? (int) $id : null;

        parent::mount();
    }

    private function source(): ?Pack
    {
        return $this->duplicateOf ? Pack::query()->find($this->duplicateOf) : null;
    }

    public function getTitle(): string
    {
        return $this->source() ? 'Дублиране на пакет' : 'Нов пакет';
    }

    protected function fillForm(): void
    {
        $this->callHook('beforeFill');

        $writer = app(PackWriter::class);
        $this->form->fill(PackFormState::toForm($this->source() ? $writer->duplicateData($this->source()) : [
            'note' => PackWriter::DEFAULT_NOTE,
            'cta_label' => PackWriter::DEFAULT_CTA,
            'items' => [''],
        ]));

        $this->callHook('afterFill');
    }

    protected function handleRecordCreation(array $data): Model
    {
        try {
            return app(PackWriter::class)->save(PackFormState::toWriter($data), null, Auth::guard('admin')->user(), duplicated: $this->source() !== null);
        } catch (CatalogRuleException $e) {
            $this->failWith($e);
        }
    }

    protected function getCreatedNotificationTitle(): ?string
    {
        return 'Пакетът е запазен.';
    }
}
