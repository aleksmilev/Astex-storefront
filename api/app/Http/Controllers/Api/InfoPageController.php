<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Content\ContentCache;
use App\Services\Content\InfoPageService;
use Illuminate\Http\JsonResponse;

class InfoPageController extends Controller
{
    public function __construct(private readonly InfoPageService $pages, private readonly ContentCache $cache) {}

    public function index(): JsonResponse
    {
        $groups = $this->cache->remember('info-pages', [], fn () => $this->pages->list());

        return response()->json(['groups' => $groups])->header('Cache-Control', 'public, max-age=60');
    }

    public function show(string $slug): JsonResponse
    {
        $page = $this->cache->remember('info-page', ['slug' => $slug], fn () => $this->pages->get($slug));

        if ($page === null) {
            return response()->json(['message' => 'Страницата не е намерена.'], 404);
        }

        return response()->json($page)->header('Cache-Control', 'public, max-age=60');
    }
}
