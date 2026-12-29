<?php

namespace App\Http\Controllers\Api;

use App\Enums\BasketKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\AddCartItemRequest;
use App\Http\Requests\SetBasketQtyRequest;
use App\Services\Baskets\BasketOwner;
use App\Services\Baskets\BasketReader;
use App\Services\Baskets\BasketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Cart writes. Every response is the full `/api/baskets` payload, so the client replaces its state in one go. */
class CartController extends Controller
{
    public function __construct(
        private readonly BasketService $baskets,
        private readonly BasketReader $reader,
    ) {}

    public function store(AddCartItemRequest $request): JsonResponse
    {
        $owner = BasketOwner::fromRequest($request);
        $this->baskets->add($owner, BasketKind::Cart, $request->toLine());

        return $this->payload($owner, 201);
    }

    public function update(SetBasketQtyRequest $request, int $item): JsonResponse
    {
        $owner = BasketOwner::fromRequest($request);
        $this->baskets->setQty($owner, BasketKind::Cart, $item, (int) $request->validated('qty'));

        return $this->payload($owner);
    }

    public function destroy(Request $request, int $item): JsonResponse
    {
        $owner = BasketOwner::fromRequest($request);
        $this->baskets->remove($owner, BasketKind::Cart, $item);

        return $this->payload($owner);
    }

    private function payload(BasketOwner $owner, int $status = 200): JsonResponse
    {
        return response()->json($this->reader->payload($owner), $status)->header('Cache-Control', 'private, no-store');
    }
}
