<?php

namespace App\Http\Controllers\Api;

use App\Enums\BasketKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\SetBasketQtyRequest;
use App\Services\Baskets\BasketOwner;
use App\Services\Baskets\BasketReader;
use App\Services\Baskets\BasketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Line writes shared by the cart and the quote list. Every response is the full `/api/baskets` payload,
 * so the client replaces its state in one go.
 */
abstract class BasketItemsController extends Controller
{
    public function __construct(
        protected readonly BasketService $baskets,
        protected readonly BasketReader $reader,
    ) {}

    abstract protected function kind(): BasketKind;

    public function update(SetBasketQtyRequest $request, int $item): JsonResponse
    {
        $owner = BasketOwner::fromRequest($request);
        $this->baskets->setQty($owner, $this->kind(), $item, (int) $request->validated('qty'));

        return $this->payload($owner);
    }

    public function destroy(Request $request, int $item): JsonResponse
    {
        $owner = BasketOwner::fromRequest($request);
        $this->baskets->remove($owner, $this->kind(), $item);

        return $this->payload($owner);
    }

    protected function payload(BasketOwner $owner, int $status = 200): JsonResponse
    {
        return response()->json($this->reader->payload($owner), $status)->header('Cache-Control', 'private, no-store');
    }
}
