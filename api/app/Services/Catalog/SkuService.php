<?php

namespace App\Services\Catalog;

use App\Models\Product;

class SkuService
{
    public function normalize(string $sku): string
    {
        return trim($sku);
    }

    /** `AX-` + (max(2000, the largest N among `AX-N` SKUs) + 1). Archived products count. */
    public function nextSku(): string
    {
        $max = (int) Product::query()
            ->whereRaw("sku ~* '^AX-[0-9]{1,9}$'")
            ->selectRaw('max(substr(sku, 4)::bigint) as n')
            ->value('n');

        return 'AX-'.(max(2000, $max) + 1);
    }

    /** `<sku>-COPY`, then `-COPY-2`, `-COPY-3` … while taken (case-insensitive). */
    public function copySku(string $sku): string
    {
        $sku = $this->normalize($sku);
        $candidate = $sku.'-COPY';

        for ($n = 2; $this->exists($candidate); $n++) {
            $candidate = $sku.'-COPY-'.$n;
        }

        return $candidate;
    }

    public function exists(string $sku, ?int $ignoreId = null): bool
    {
        return Product::query()
            ->whereRaw('lower(sku) = ?', [mb_strtolower($this->normalize($sku))])
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists();
    }
}
