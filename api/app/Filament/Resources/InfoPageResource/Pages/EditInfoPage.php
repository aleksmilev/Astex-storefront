<?php

namespace App\Filament\Resources\InfoPageResource\Pages;

use App\Filament\Resources\InfoPageResource;
use App\Filament\Support\MapsCatalogErrors;
use App\Models\InfoPage;
use App\Services\Content\InfoPageService;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

/** Last write wins, like the demo. Everything goes through InfoPageService. */
class EditInfoPage extends EditRecord
{
    use MapsCatalogErrors;

    protected static string $resource = InfoPageResource::class;

    public function getTitle(): string
    {
        return 'Страница: '.$this->getRecord()->title;
    }

    protected function mutateFormDataBeforeFill(array $data): array
    {
        $data['sections'] = array_map(fn (array $s) => ['heading' => $s['heading'], 'html' => $s['html']], $data['sections'] ?? []);

        return $data;
    }

    /** @param  array<string, mixed>  $data */
    protected function handleRecordUpdate(Model $record, array $data): Model
    {
        /** @var InfoPage $record */
        try {
            app(InfoPageService::class)->save($record->slug, [
                'title' => (string) ($data['title'] ?? ''),
                'lead' => (string) ($data['lead'] ?? ''),
                'photo_path' => $data['photo_path'] ?? null,
                'needs_legal_review' => (bool) ($data['needs_legal_review'] ?? false),
                'sections' => array_map(
                    fn (array $s) => ['heading' => (string) ($s['heading'] ?? ''), 'html' => (string) ($s['html'] ?? '')],
                    array_values($data['sections'] ?? []),
                ),
            ], Auth::guard('admin')->user());
        } catch (ValidationException $e) {
            // Service errors use list indices (`sections.0.heading`); the form's repeater uses uuid keys.
            throw ValidationException::withMessages(
                collect($e->errors())->mapWithKeys(fn (array $messages, string $field) => [$this->formFieldFor($field) => $messages])->all()
            );
        }

        return $record->refresh();
    }

    protected function afterSave(): void
    {
        $this->fillForm();
    }

    protected function getSavedNotificationTitle(): ?string
    {
        return 'Промените са запазени.';
    }

    protected function getRedirectUrl(): ?string
    {
        return null;
    }
}
