<?php

namespace App\Services\Orders;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * Some cart lines cannot be ordered (rule 16). Rendered as a 422 with `errors.lines`, one entry per line:
 * `{basket_item_id, reason: 'unavailable'|'on_request'|'options_changed'}`.
 */
class CheckoutLinesException extends RuntimeException
{
    public const GENERAL = 'Някои продукти не могат да бъдат поръчани.';

    public const OPTIONS_CHANGED = 'Опциите на продукта са променени. Изберете ги отново.';

    /** @param  list<array{basket_item_id: int, reason: string}>  $lines */
    public function __construct(public readonly array $lines)
    {
        $onlyOptions = $lines !== [] && collect($lines)->every(fn (array $l) => $l['reason'] === 'options_changed');

        parent::__construct($onlyOptions ? self::OPTIONS_CHANGED : self::GENERAL);
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'errors' => ['lines' => $this->lines],
        ], 422);
    }
}
