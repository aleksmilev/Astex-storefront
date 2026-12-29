<?php

namespace App\Filament\Resources\NewsletterSubscriberResource\Pages;

use App\Filament\Resources\NewsletterSubscriberResource;
use App\Services\Newsletter\NewsletterService;
use Filament\Actions\Action;
use Filament\Resources\Pages\ListRecords;

class ListNewsletterSubscribers extends ListRecords
{
    protected static string $resource = NewsletterSubscriberResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Action::make('export')
                ->label('Експорт CSV')
                ->icon('heroicon-o-arrow-down-tray')
                ->action(function () {
                    $service = app(NewsletterService::class);

                    return response()->streamDownload(function () use ($service): void {
                        $out = fopen('php://output', 'w');
                        $service->writeConfirmedCsv($out);
                        fclose($out);
                    }, $service->csvFileName(), ['Content-Type' => 'text/csv; charset=UTF-8']);
                }),
        ];
    }
}
