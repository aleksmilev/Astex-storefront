<?php

namespace App\Filament\Support;

use App\Services\Catalog\ProductWriter;
use App\Support\Money;
use InvalidArgumentException;

/** Converts between the product form's state and the shape ProductWriter reads and writes. */
final class ProductFormState
{
    /**
     * @param  array<string, mixed>  $writerData  {@see ProductWriter::formData()}
     * @return array<string, mixed>
     */
    public static function toForm(array $writerData): array
    {
        $writerData['price'] = Money::toDecimalString((int) ($writerData['price_cents'] ?? 0));

        return $writerData;
    }

    /**
     * @param  array<string, mixed>  $form
     * @return array<string, mixed>
     */
    public static function toWriter(array $form): array
    {
        try {
            $form['price_cents'] = Money::fromDecimalString((string) ($form['price'] ?? ''));
        } catch (InvalidArgumentException) {
            $form['price_cents'] = null;
        }
        unset($form['price']);

        $form['images'] = array_values(array_filter($form['images'] ?? [], fn ($image) => filled($image['path'] ?? null)));

        return $form;
    }
}
