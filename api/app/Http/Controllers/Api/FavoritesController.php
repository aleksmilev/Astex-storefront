<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Baskets\BasketOwner;
use App\Services\Baskets\BasketReader;
use App\Services\Baskets\BasketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Idempotent add and remove. Both return the full `/api/baskets` payload. */
class FavoritesController extends Controller
{
    public function __construct(
        private readonly BasketService $baskets,
        private readonly BasketReader $reader,
    ) {}

    public function store(Request $request, int $product): JsonResponse
    {
        $owner = BasketOwner::fromRequest($request);
        $this->baskets->addFavorite($owner, $product);

        return $this->payload($owner);
    }

    public function destroy(Request $request, int $product): JsonResponse
    {
        $owner = BasketOwner::fromRequest($request);
        $this->baskets->removeFavorite($owner, $product);

        return $this->payload($owner);
    }

    private function payload(BasketOwner $owner): JsonResponse
    {
        return response()->json($this->reader->payload($owner))->header('Cache-Control', 'private, no-store');
    }
}
