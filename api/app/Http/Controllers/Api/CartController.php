<?php

namespace App\Http\Controllers\Api;

use App\Enums\BasketKind;
use App\Http\Requests\AddCartItemRequest;
use App\Services\Baskets\BasketOwner;
use Illuminate\Http\JsonResponse;

class CartController extends BasketItemsController
{
    protected function kind(): BasketKind
    {
        return BasketKind::Cart;
    }

    public function store(AddCartItemRequest $request): JsonResponse
    {
        $owner = BasketOwner::fromRequest($request);
        $this->baskets->add($owner, BasketKind::Cart, $request->toLine());

        return $this->payload($owner, 201);
    }
}
