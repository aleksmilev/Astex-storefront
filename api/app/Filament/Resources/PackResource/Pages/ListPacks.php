<?php

namespace App\Filament\Resources\PackResource\Pages;

use App\Filament\Resources\PackResource;
use App\Services\Catalog\PackWriter;
use Filament\Actions\CreateAction;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\ListRecords;
use Illuminate\Support\Facades\Auth;

class ListPacks extends ListRecords
{
    protected static string $resource = PackResource::class;

    protected function getHeaderActions(): array
    {
        return [CreateAction::make()->label('Нов пакет')->icon('heroicon-o-plus')];
    }

    /** Drag-and-drop ordering goes through PackWriter (positions 1..n, one audit entry). */
    public function reorderTable(array $order, int|string|null $draggedRecordKey = null): void
    {
        app(PackWriter::class)->reorder($order, Auth::guard('admin')->user());

        Notification::make()->title('Подредбата е запазена.')->success()->send();
    }
}
