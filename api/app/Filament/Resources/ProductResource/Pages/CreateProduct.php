<?php

namespace App\Filament\Resources\ProductResource\Pages;

use App\Filament\Resources\ProductResource;
use Filament\Resources\Pages\CreateRecord;

/** The form arrives in task 04.3. */
class CreateProduct extends CreateRecord
{
    protected static string $resource = ProductResource::class;

    public function getTitle(): string
    {
        return request()->query('duplicate') ? 'Дублиране на продукт' : 'Нов продукт';
    }
}
