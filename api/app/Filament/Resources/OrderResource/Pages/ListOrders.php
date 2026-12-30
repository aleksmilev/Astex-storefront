<?php

namespace App\Filament\Resources\OrderResource\Pages;

use App\Enums\OrderStatus;
use App\Filament\Resources\OrderResource;
use App\Filament\Support\NavBadge;
use App\Services\Orders\OrdersCsvExporter;
use Filament\Actions\Action;
use Filament\Resources\Pages\ListRecords;

class ListOrders extends ListRecords
{
    protected static string $resource = OrderResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Action::make('export')
                ->label('Експорт CSV')
                ->icon('heroicon-o-arrow-down-tray')
                ->color('gray')
                ->action(function () {
                    $exporter = app(OrdersCsvExporter::class);
                    $orders = $this->getFilteredSortedTableQuery();

                    return response()->streamDownload(function () use ($exporter, $orders): void {
                        $out = fopen('php://output', 'w');
                        $exporter->write($out, $orders->cursor());
                        fclose($out);
                    }, $exporter->fileName(), ['Content-Type' => 'text/csv; charset=UTF-8']);
                }),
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
