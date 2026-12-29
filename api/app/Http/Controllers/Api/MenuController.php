<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Catalog\MenuBuilder;
use Illuminate\Http\JsonResponse;

class MenuController extends Controller
{
    public function __invoke(MenuBuilder $menu): JsonResponse
    {
        return response()->json($menu->build());
    }
}
