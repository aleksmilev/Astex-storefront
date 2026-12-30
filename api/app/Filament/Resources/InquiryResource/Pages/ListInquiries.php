<?php

namespace App\Filament\Resources\InquiryResource\Pages;

use App\Filament\Resources\InquiryResource;
use App\Filament\Support\NavBadge;
use Filament\Actions\Action;
use Filament\Resources\Pages\ListRecords;

class ListInquiries extends ListRecords
{
    protected static string $resource = InquiryResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Action::make('refresh')
                ->label('Обнови')
                ->icon('heroicon-o-arrow-path')
                ->color('gray')
                ->action(fn () => NavBadge::forget('requests.new')),
        ];
    }
}
