<?php

namespace Tests\Feature;

use Tests\TestCase;

class SanctumCsrfTest extends TestCase
{
    public function test_csrf_cookie_endpoint_sets_the_xsrf_token(): void
    {
        $this->get('/sanctum/csrf-cookie')
            ->assertNoContent()
            ->assertCookie('XSRF-TOKEN');
    }

    public function test_session_cookie_uses_the_astex_name_and_lax_same_site(): void
    {
        $this->assertSame('astex_session', config('session.cookie'));
        $this->assertSame('lax', config('session.same_site'));
        $this->assertFalse(config('cors.supports_credentials'));
    }
}
