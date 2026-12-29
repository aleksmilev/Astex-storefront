<?php

namespace App\Http\Controllers\Api;

use App\Enums\BasketKind;
use App\Http\Requests\AddQuoteItemRequest;
use App\Services\Baskets\BasketOwner;
use Illuminate\Http\JsonResponse;

class QuoteController extends BasketItemsController
{
    protected function kind(): BasketKind
    {
        return BasketKind::Quote;
    }

    public function store(AddQuoteItemRequest $request): JsonResponse
    {
        $owner = BasketOwner::fromRequest($request);
        $this->baskets->add($owner, BasketKind::Quote, $request->toLine());

        return $this->payload($owner, 201);
    }
}
