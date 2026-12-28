<?php

namespace App\Filament\Support;

use App\Services\Catalog\CatalogRuleException;
use Illuminate\Validation\ValidationException;

/**
 * Turns a catalog rule failure into a field error on the page's form, so Filament shows the message under
 * the field and switches to the tab that holds it. Validator field paths use list indices
 * (`images.0.alt`); Repeater state uses uuid keys, so indices are translated through the current state.
 */
trait MapsCatalogErrors
{
    /** @return array<string, string> validator field => form field */
    protected function errorFieldAliases(): array
    {
        return [];
    }

    protected function failWith(CatalogRuleException $e): never
    {
        throw ValidationException::withMessages([$this->formFieldFor($e->field() ?? '') => $e->getMessage()]);
    }

    protected function formFieldFor(string $field): string
    {
        $aliases = $this->errorFieldAliases();
        $field = $aliases[$field] ?? $field;
        $node = $this->data ?? [];
        $path = ['data'];

        foreach (explode('.', $field) as $segment) {
            if (is_array($node) && ctype_digit($segment) && array_is_list($node) === false) {
                $keys = array_keys($node);
                $segment = (string) ($keys[(int) $segment] ?? $segment);
            }

            $path[] = $segment;
            $node = is_array($node) ? ($node[$segment] ?? null) : null;
        }

        return implode('.', $path);
    }
}
