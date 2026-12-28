<?php

namespace App\Filament\Resources\CategoryResource\Pages;

use App\Enums\CategoryKind;
use App\Filament\Resources\CategoryResource;
use App\Filament\Support\CategoryFormState;
use App\Filament\Support\MapsCatalogErrors;
use App\Models\CategoryGroup;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\CategoryWriter;
use Filament\Resources\Pages\CreateRecord;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

class CreateCategory extends CreateRecord
{
    use MapsCatalogErrors;

    protected static string $resource = CategoryResource::class;

    public function getTitle(): string
    {
        return 'Нова категория';
    }

    protected function fillForm(): void
    {
        $this->callHook('beforeFill');

        $this->form->fill([
            'kind' => CategoryKind::Listing->value,
            'category_group_id' => CategoryGroup::ordered()->value('id'),
            'attributes' => [],
            'complements' => [],
        ]);

        $this->callHook('afterFill');
    }

    protected function handleRecordCreation(array $data): Model
    {
        try {
            return app(CategoryWriter::class)->save(CategoryFormState::toWriter($data), null, Auth::guard('admin')->user());
        } catch (CatalogRuleException $e) {
            $this->failWith($e);
        }
    }

    protected function getCreatedNotificationTitle(): ?string
    {
        return 'Категорията е запазена.';
    }
}
