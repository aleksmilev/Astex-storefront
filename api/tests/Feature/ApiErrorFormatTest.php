<?php

namespace Tests\Feature;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class ApiErrorFormatTest extends TestCase
{
    public function test_unknown_api_route_returns_bulgarian_json_404(): void
    {
        $this->getJson('/api/nope')
            ->assertNotFound()
            ->assertExactJson(['message' => 'Не е намерено.']);

        // Also without the JSON Accept header: every /api/* path answers JSON.
        $this->get('/api/nope')->assertNotFound()->assertExactJson(['message' => 'Не е намерено.']);
    }

    public function test_validation_errors_use_the_422_shape_with_bulgarian_messages(): void
    {
        Route::post('/api/__test/validate', function (Request $request) {
            $request->validate([
                'name' => ['required', 'max:5'],
                'email' => ['required', 'email'],
            ]);
        });

        $this->postJson('/api/__test/validate', [])
            ->assertStatus(422)
            ->assertJsonPath('errors.name.0', 'Попълнете „Име“.')
            ->assertJsonPath('errors.email.0', 'Попълнете „Имейл“.');

        $this->postJson('/api/__test/validate', ['name' => 'Too long name', 'email' => 'x'])
            ->assertStatus(422)
            ->assertJsonPath('errors.name.0', '„Име“ е твърде дълго.')
            ->assertJsonPath('errors.email.0', 'Въведете валиден имейл за „Имейл“.');
    }

    public function test_other_statuses_have_bulgarian_json_messages(): void
    {
        Route::get('/api/__test/401', fn () => throw new AuthenticationException);
        Route::get('/api/__test/403', fn () => abort(403));
        Route::get('/api/__test/419', fn () => throw new TokenMismatchException);
        Route::get('/api/__test/500', fn () => throw new \RuntimeException('secret internals'));
        Route::get('/api/__test/only-get', fn () => 'ok');

        $this->getJson('/api/__test/401')->assertStatus(401)->assertExactJson(['message' => 'Необходим е вход.']);
        $this->getJson('/api/__test/403')->assertStatus(403)->assertExactJson(['message' => 'Нямате достъп.']);
        $this->getJson('/api/__test/419')->assertStatus(419)
            ->assertExactJson(['message' => 'Сесията е изтекла. Презаредете страницата.']);
        $this->postJson('/api/__test/only-get')->assertStatus(405)
            ->assertExactJson(['message' => 'Методът не е разрешен.']);

        config(['app.debug' => false]);
        $response = $this->getJson('/api/__test/500')->assertStatus(500);
        $response->assertExactJson(['message' => 'Възникна грешка. Опитайте отново.']);
        $this->assertStringNotContainsString('secret internals', $response->getContent());
    }

    public function test_too_many_requests_returns_bulgarian_json_429(): void
    {
        Route::get('/api/__test/limited', fn () => 'ok')->middleware('throttle:1,1');

        $this->getJson('/api/__test/limited')->assertOk();
        $this->getJson('/api/__test/limited')->assertStatus(429)
            ->assertJson(['message' => 'Твърде много опити. Опитайте отново след малко.']);
    }
}
