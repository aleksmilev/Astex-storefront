<?php

namespace Tests\Support\Lockable;

use App\Filament\Support\OptimisticLock as OptimisticLockTrait;
use Filament\Resources\Pages\EditRecord;

class EditThing extends EditRecord
{
    use OptimisticLockTrait;

    protected static string $resource = ThingResource::class;

    protected function getRedirectUrl(): ?string
    {
        return null;
    }
}
