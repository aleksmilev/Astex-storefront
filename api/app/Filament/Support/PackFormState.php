<?php

namespace App\Filament\Support;

use App\Models\Pack;

/** Converts between a Pack and the pack form state (items are `{text}` rows so each row can be numbered). */
final class PackFormState
{
    /**
     * @param  array<string, mixed>  $data  Pack attributes or PackWriter::duplicateData()
     * @return array<string, mixed>
     */
    public static function toForm(array $data): array
    {
        $data['items'] = array_map(fn ($text) => ['text' => $text], array_values($data['items'] ?? ['']));

        return $data;
    }

    public static function fromPack(Pack $pack): array
    {
        return self::toForm($pack->only(['name', 'title', 'seats', 'items', 'note', 'cta_label', 'image_path', 'image_alt']));
    }

    /**
     * @param  array<string, mixed>  $form
     * @return array<string, mixed>
     */
    public static function toWriter(array $form): array
    {
        $form['items'] = array_map(fn ($row) => (string) ($row['text'] ?? ''), array_values($form['items'] ?? []));
        $form['image_path'] = is_string($form['image_path'] ?? null) ? $form['image_path'] : '';

        return $form;
    }
}
