<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MeOrderListResource;
use App\Http\Resources\MeOrderResource;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The signed-in customer's own orders (segment 14, rules 27–28). Another customer's number is a 404. */
class MeOrdersController extends Controller
{
    private const PER_PAGE = 10;

    public function index(Request $request): JsonResponse
    {
        $perPage = min(50, max(1, (int) $request->query('per_page', self::PER_PAGE)));

        $page = Order::query()
            ->where('customer_id', $request->user('customer')->getKey())
            ->withSum('items as items_qty_sum', 'qty')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage, page: max(1, (int) $request->query('page', 1)));

        return response()->json([
            'data' => collect($page->items())->map(fn (Order $o) => (new MeOrderListResource($o))->resolve($request))->all(),
            'meta' => [
                'total' => $page->total(),
                'page' => $page->currentPage(),
                'per_page' => $page->perPage(),
                'last_page' => max(1, $page->lastPage()),
            ],
        ]);
    }

    public function show(Request $request, string $number): JsonResponse
    {
        $order = Order::query()
            ->where('customer_id', $request->user('customer')->getKey())
            ->where('number', $number)
            ->firstOrFail();

        return (new MeOrderResource($order))->response();
    }
}
