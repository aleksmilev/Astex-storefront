<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PackResource;
use App\Models\Pack;
use Illuminate\Http\JsonResponse;

class PackController extends Controller
{
    public function index(): JsonResponse
    {
        $packs = Pack::query()->visible()->ordered()->get();

        return response()->json(['data' => $packs->map(fn (Pack $p) => (new PackResource($p))->resolve())->all()]);
    }
}
