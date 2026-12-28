<?php

namespace App\Filament\Resources\ProductResource\Pages;

use App\Filament\Resources\ProductResource;
use App\Filament\Support\MapsCatalogErrors;
use App\Filament\Support\ProductFormState;
use App\Models\Category;
use App\Models\Product;
use App\Services\Catalog\CatalogRuleException;
use App\Services\Catalog\ProductWriter;
use App\Services\Catalog\SkuService;
use Filament\Resources\Pages\CreateRecord;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/**
 * "Нов продукт", and "Дублиране на продукт" when opened with `?duplicate={id}`: a prefilled form that
 * saves nothing until the admin presses save.
 */
class CreateProduct extends CreateRecord
{
    use MapsCatalogErrors;

    protected static string $resource = ProductResource::class;

    /** The product being duplicated. A Livewire property, because later requests no longer carry the query string. */
    public ?int $duplicateOf = null;

    public function mount(): void
    {
        $id = request()->query('duplicate');
        $this->duplicateOf = is_numeric($id) ? (int) $id : null;

        parent::mount();
    }

    public function getTitle(): string
    {
        return $this->duplicateSource() ? 'Дублиране на продукт' : 'Нов продукт';
    }

    protected function errorFieldAliases(): array
    {
        return ['price_cents' => 'price', 'discount.value' => 'discount.value_input'];
    }

    private function duplicateSource(): ?Product
    {
        return $this->duplicateOf ? Product::query()->find($this->duplicateOf) : null;
    }

    protected function fillForm(): void
    {
        $this->callHook('beforeFill');

        $this->form->fill(ProductFormState::toForm($this->initialData()));

        $this->callHook('afterFill');
    }

    /** @return array<string, mixed> */
    private function initialData(): array
    {
        if ($source = $this->duplicateSource()) {
            return app(ProductWriter::class)->duplicateData($source);
        }

        return [
            'sku' => app(SkuService::class)->nextSku(),
            'category_id' => Category::query()->active()->listing()->ordered()->value('categories.id'),
            'in_stock' => true,
            'price_cents' => 0,
            'discount' => ['on' => false, 'kind' => 'percent', 'display' => 'percent'],
            'images' => [],
            'options' => [],
            'spec_lines' => [''],
            'attribute_values' => [],
        ];
    }

    protected function handleRecordCreation(array $data): Model
    {
        // Duplicates carry the source's options and specs, which no tab edits yet (04.5).
        $data = array_replace($this->duplicateSource() ? app(ProductWriter::class)->duplicateData($this->duplicateSource()) : [], ProductFormState::toWriter($data));

        try {
            return app(ProductWriter::class)->create($data, Auth::guard('admin')->user(), duplicated: $this->duplicateSource() !== null);
        } catch (CatalogRuleException $e) {
            $this->failWith($e);
        }
    }

    protected function getCreatedNotificationTitle(): ?string
    {
        return 'Продуктът е запазен.';
    }
}
