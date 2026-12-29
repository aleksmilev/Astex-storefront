<?php

namespace App\Observers;

use App\Models\Product;
use App\Services\Content\HomeLayoutService;

/**
 * Archiving a product removes it from both home lists (demo `setArchived`). Catalog admin needs no extra code:
 * it only sets `is_archived`.
 */
class ProductHomeListObserver
{
    public function __construct(private readonly HomeLayoutService $home) {}

    public function updated(Product $product): void
    {
        if ($product->wasChanged('is_archived') && $product->is_archived) {
            $this->home->removeProduct($product->id);
        }
    }
}
