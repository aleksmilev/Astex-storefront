<?php

namespace Tests\Feature\Baskets;

use App\Services\Baskets\BasketOwner;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Cookie;
use Tests\TestCase;

class BasketOwnerTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Dummy routes: the real basket endpoints arrive in 07.2 and later.
        Route::middleware('api')->prefix('api/_test')->group(function () {
            Route::get('read', fn (Request $r) => response()->json([
                'empty' => BasketOwner::fromRequest($r)->isEmpty(),
                'token' => BasketOwner::fromRequest($r)->guestToken,
            ]));
            Route::post('write', fn (Request $r) => response()->json([
                'token' => BasketOwner::fromRequest($r)->ensureToken(),
            ]));
            Route::post('forget', function (Request $r) {
                BasketOwner::fromRequest($r)->forgetGuestCookie();

                return response()->json(['ok' => true]);
            });
        });
    }

    private function guestCookie($response): ?Cookie
    {
        foreach ($response->headers->getCookies() as $cookie) {
            if ($cookie->getName() === 'astex_guest') {
                return $cookie;
            }
        }

        return null;
    }

    public function test_a_read_without_cookie_is_empty_and_sets_no_cookie(): void
    {
        $response = $this->getJson('/api/_test/read')->assertOk()->assertJson(['empty' => true, 'token' => null]);

        $this->assertNull($this->guestCookie($response));
    }

    public function test_the_first_write_issues_an_httponly_lax_cookie_for_180_days(): void
    {
        $response = $this->postJson('/api/_test/write')->assertOk();
        $token = $response->json('token');

        $this->assertTrue(Str::isUuid($token));

        $cookie = $this->guestCookie($response);
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('lax', $cookie->getSameSite());
        $this->assertSame('/', $cookie->getPath());
        $this->assertEqualsWithDelta(time() + 180 * 86400, $cookie->getExpiresTime(), 5);
    }

    public function test_the_cookie_value_on_the_wire_is_encrypted(): void
    {
        $response = $this->postJson('/api/_test/write')->assertOk();
        $token = $response->json('token');

        $raw = $this->guestCookie($response)->getValue();

        $this->assertStringNotContainsString($token, $raw);
        $this->assertNotSame($token, $raw);
    }

    public function test_a_request_with_the_cookie_resolves_the_same_owner(): void
    {
        $first = $this->postJson('/api/_test/write');
        $token = $first->json('token');
        $cookie = $this->guestCookie($first);

        // Send the encrypted value back exactly as a browser would.
        $this->withUnencryptedCookies([])->call('GET', '/api/_test/read', [], ['astex_guest' => $cookie->getValue()], [], ['HTTP_ACCEPT' => 'application/json'])
            ->assertOk()
            ->assertJson(['empty' => false, 'token' => $token]);
    }

    public function test_a_write_with_an_existing_cookie_keeps_the_token_and_refreshes_the_cookie(): void
    {
        $first = $this->postJson('/api/_test/write');
        $cookie = $this->guestCookie($first);

        $second = $this->call('POST', '/api/_test/write', [], ['astex_guest' => $cookie->getValue()], [], ['HTTP_ACCEPT' => 'application/json']);

        $this->assertSame($first->json('token'), $second->json('token'));
        $this->assertNotNull($this->guestCookie($second));
    }

    public function test_a_plain_or_invalid_cookie_value_is_ignored(): void
    {
        $this->call('GET', '/api/_test/read', [], ['astex_guest' => (string) Str::uuid()], [], ['HTTP_ACCEPT' => 'application/json'])
            ->assertOk()
            ->assertJson(['empty' => true]);
    }

    public function test_works_for_stateful_spa_requests_too_without_a_double_encryption(): void
    {
        $headers = ['Origin' => 'http://localhost:4200', 'Referer' => 'http://localhost:4200/'];

        $this->withHeaders($headers)->get('/sanctum/csrf-cookie');
        $first = $this->withHeaders($headers)->postJson('/api/_test/write');
        $token = $first->json('token');
        $cookie = $this->guestCookie($first);
        $this->assertNotNull($cookie);
        $this->assertStringNotContainsString($token, $cookie->getValue());

        $this->withHeaders($headers)
            ->call('GET', '/api/_test/read', [], ['astex_guest' => $cookie->getValue()], [], [
                'HTTP_ACCEPT' => 'application/json', 'HTTP_ORIGIN' => 'http://localhost:4200', 'HTTP_REFERER' => 'http://localhost:4200/',
            ])
            ->assertJson(['token' => $token]);
    }

    public function test_forgetting_the_guest_cookie_queues_an_expired_cookie(): void
    {
        $response = $this->postJson('/api/_test/forget')->assertOk();

        $cookie = $this->guestCookie($response);
        $this->assertNotNull($cookie);
        $this->assertLessThan(time(), $cookie->getExpiresTime());
    }

    public function test_the_middleware_is_only_on_api_routes(): void
    {
        Route::get('/_test/web-write', function (Request $r) {
            BasketOwner::fromRequest($r)->ensureToken();

            return 'ok';
        });

        $response = $this->get('/_test/web-write')->assertOk();

        $this->assertNull($this->guestCookie($response));
    }

    public function test_a_customer_owner_gets_no_token_and_no_cookie(): void
    {
        $owner = BasketOwner::forCustomer(7);

        $this->assertNull($owner->ensureToken());
        $this->assertNull($owner->pendingCookie());
        $this->assertFalse($owner->isEmpty());
    }
}
