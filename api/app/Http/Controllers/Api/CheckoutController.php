<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CheckoutRequest;
use App\Http\Resources\OrderConfirmationResource;
use App\Models\Order;
use App\Services\Baskets\BasketOwner;
use App\Services\Orders\OrderPlacer;
use App\Support\ConfirmationToken;
use Illuminate\Http\JsonResponse;

/** Places an order from the cart (segment 14). Personal: never cached. */
class CheckoutController extends Controller
{
    public function __construct(private readonly OrderPlacer $placer) {}

    public function store(CheckoutRequest $request): JsonResponse
    {
        $order = $this->placer->place(BasketOwner::fromRequest($request), $request->checkoutData(), $request->idempotencyKey());

        return $this->respond($order, $order->wasRecentlyCreated ? 201 : 200, ConfirmationToken::make($order->id));
    }

    /** Reloads the confirmation page without a login, with the signed token from the checkout response. */
    public function confirmation(string $token): JsonResponse
    {
        $id = ConfirmationToken::orderId($token);
        $order = $id === null ? null : Order::query()->find($id);

        abort_if($order === null, 404);

        return $this->respond($order, 200, $token);
    }

    private function respond(Order $order, int $status, string $token): JsonResponse
    {
        return (new OrderConfirmationResource($order->loadMissing('items'), $token))
            ->response()
            ->setStatusCode($status)
            ->header('Cache-Control', 'private, no-store');
    }
}
