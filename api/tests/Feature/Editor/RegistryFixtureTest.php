<?php

namespace Tests\Feature\Editor;

use Tests\TestCase;

/** The storefront hooks test reads this fixture; it must not drift from the API registry. */
class RegistryFixtureTest extends TestCase
{
    public function test_web_fixture_matches_the_content_registry(): void
    {
        $file = base_path('../web/src/app/features/editor/registry-groups.json');
        // The dev api container mounts only api/; CI and a plain checkout see both folders.
        if (! is_file($file)) {
            $this->markTestSkipped('web/ is not mounted next to api/.');
        }

        $fixture = json_decode(file_get_contents($file), true);
        $registry = array_map(fn (array $g) => ['id' => $g['id'], 'page' => $g['page']], config('content.groups'));

        $this->assertSame($registry, $fixture);
    }
}
