<?php

namespace App\Filament\Resources\OrderResource\Pages;

use App\Enums\OrderStatus;
use App\Filament\Resources\OrderResource;
use App\Filament\Support\NavBadge;
use Filament\Actions\Action;
use Filament\Resources\Pages\ListRecords;

class ListOrders extends ListRecords
{
    protected static string $resource = OrderResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Action::make('refresh')
                ->label('Обнови')
                ->icon('heroicon-o-arrow-path')
                ->color('gray')
                ->action(fn () => NavBadge::forget('orders.placed')),
        ];
    }

    /** «Изчисти» resets every filter, the search and the status too (to «Всички», unlike the first visit). */
    public function resetTableFiltersForm(): void
    {
        $this->resetTableSearch();
        $this->getTableFiltersForm()->fill(['status' => ['value' => OrderResource::ALL_STATUSES]]);
        $this->handleTableFilterUpdates();
    }

    /** True while the filters are exactly the first-visit default: status «Нова», no search, no dates. */
    public function filtersAreDefault(): bool
    {
        $status = $this->tableFilters['status']['value'] ?? null;
        $period = $this->tableFilters['period'] ?? [];

        return $status === OrderStatus::Placed->value
            && blank($this->tableSearch)
            && blank($period['from'] ?? null)
            && blank($period['until'] ?? null);
    }
}
