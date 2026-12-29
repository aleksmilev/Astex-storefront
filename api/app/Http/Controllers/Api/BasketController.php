<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Baskets\BasketOwner;
use App\Services\Baskets\BasketReader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BasketController extends Controller
{
    public function __construct(private readonly BasketReader $reader) {}

    /** Cart, quote list and favorites, priced live. Read-only: no basket is created and no cookie is set. */
    public function index(Request $request): JsonResponse
    {
        return response()->json($this->reader->payload(BasketOwner::fromRequest($request)))
            ->header('Cache-Control', 'private, no-store');
    }
}
