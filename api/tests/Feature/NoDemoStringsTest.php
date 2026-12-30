<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\File;
use Tests\TestCase;

/**
 * The demo's notices and sample data must not reach the product (segment 16 rule 18): scans the API code, views,
 * language files, config, routes and seeders for forbidden patterns. Legitimate hits (placeholders, dev sample data)
 * are listed in tests/Fixtures/no-demo-strings-allow.json as "path relative to api/ => [patterns]". The storefront is
 * scanned by web/src/no-demo-strings.spec.ts (the web sources are not mounted into this container).
 */
class NoDemoStringsTest extends TestCase
{
    private const PATTERNS = [
        'Демонстрац', 'демо', 'симулир', 'примерн', 'Примерна Фирма', 'Иван Петров',
        'лв.', 'astex.example', '000000000',
    ];

    private const SKIP_DIRS = ['node_modules', 'vendor', 'storage', 'dist', '.angular', 'bootstrap/cache', 'public/build'];

    private const EXTENSIONS = ['php', 'ts', 'html', 'json', 'css', 'md', 'yaml', 'yml', 'env', 'example', 'template', 'sh'];

    public function test_no_demo_notices_or_sample_data_in_the_product(): void
    {
        $root = base_path();
        $allow = json_decode(File::get(base_path('tests/Fixtures/no-demo-strings-allow.json')), true);
        $hits = [];

        foreach (['app', 'resources', 'lang', 'config', 'database', 'routes'] as $dir) {
            foreach ($this->files("$root/$dir") as $file) {
                $relative = substr($file, strlen($root) + 1);
                if (str_ends_with($relative, '.spec.ts') || str_starts_with($relative, 'database/seeders/assets')) {
                    continue;
                }
                $text = File::get($file);
                foreach (self::PATTERNS as $pattern) {
                    if (mb_stripos($text, $pattern) !== false && ! in_array($pattern, $allow[$relative] ?? [], true)) {
                        $hits[] = "$relative: $pattern";
                    }
                }
            }
        }

        $this->assertSame([], $hits, "Demo strings found. Remove them or, for a real placeholder, list them in no-demo-strings-allow.json:\n".implode("\n", $hits));
    }

    /** @return iterable<string> */
    private function files(string $dir): iterable
    {
        $iterator = new \RecursiveIteratorIterator(new \RecursiveCallbackFilterIterator(
            new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS),
            function (\SplFileInfo $f) {
                foreach (self::SKIP_DIRS as $skip) {
                    if (str_contains($f->getPathname(), "/$skip")) {
                        return false;
                    }
                }

                return true;
            },
        ));

        foreach ($iterator as $file) {
            if ($file->isFile() && in_array(strtolower($file->getExtension()), self::EXTENSIONS, true)) {
                yield $file->getPathname();
            }
        }
    }
}
