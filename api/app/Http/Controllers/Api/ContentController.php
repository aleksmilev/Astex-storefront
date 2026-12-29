<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Content\ContentCache;
use App\Services\Content\ContentRepository;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContentController extends Controller
{
    public function __invoke(Request $request, ContentRepository $content, ContentCache $cache): JsonResponse
    {
        $groups = $request->query('groups');
        $prefixes = is_string($groups)
            ? array_values(array_filter(array_map('trim', explode(',', $groups))))
            : null;
        $prefixes = $prefixes === [] ? null : $prefixes;

        $data = $cache->remember('content', ['groups' => $prefixes], function () use ($content, $prefixes) {
            $merged = $content->forPrefixes($prefixes);

            // `path` is internal; clients get URLs.
            $merged['images'] = array_map(fn (array $i) => array_diff_key($i, ['path' => 1]), $merged['images']);

            return $merged;
        });

        // Empty maps must stay JSON objects.
        $data = array_map(fn (array $map) => $map === [] ? new \stdClass : $map, $data);

        return response()->json($data)->header('Cache-Control', 'public, max-age=60');
    }
}
