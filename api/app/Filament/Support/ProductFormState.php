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

        $discount = $writerData['discount'] ?? [];
        $value = (int) ($discount['value'] ?? 0);
        $discount['value_input'] = $value === 0 ? '' : (($discount['kind'] ?? 'percent') === 'amount' ? Money::toDecimalString($value) : PricePreview::percentText($value));
        unset($discount['value']);
        $discount += ['on' => false, 'kind' => 'percent', 'display' => 'percent', 'starts_on' => null, 'ends_on' => null];
        $writerData['discount'] = $discount;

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

        if (isset($form['discount'])) {
            $discount = $form['discount'];
            $discount['value'] = PricePreview::parseValue((string) ($discount['value_input'] ?? ''));
            unset($discount['value_input']);
            $form['discount'] = $discount;
        }

        $form['images'] = array_values(array_filter($form['images'] ?? [], fn ($image) => filled($image['path'] ?? null)));

        return $form;
    }
}
