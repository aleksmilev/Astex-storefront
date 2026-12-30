<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * `robots.txt` for both hosts (segment 16 rule 8): the storefront lists what crawlers should skip and points to the
 * sitemap; the admin host disallows everything.
 */
class RobotsController extends Controller
{
    /** Paths of personal pages, search and the API (they are also `noindex`). */
    private const DISALLOWED = ['/api/', '/kolichka', '/porachka', '/profil', '/zapitvane', '/lyubimi', '/tarsene'];

    public function __invoke(Request $request): Response
    {
        $adminDomain = config('admin.domain');

        if ($adminDomain && strcasecmp($request->getHost(), $adminDomain) === 0) {
            $body = "User-agent: *\nDisallow: /\n";
        } else {
            $lines = ['User-agent: *'];
            foreach (self::DISALLOWED as $path) {
                $lines[] = 'Disallow: '.$path;
            }
            $lines[] = 'Sitemap: '.rtrim((string) config('app.frontend_url'), '/').'/sitemap.xml';
            $body = implode("\n", $lines)."\n";
        }

        return response($body, 200, [
            'Content-Type' => 'text/plain; charset=UTF-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }
}
