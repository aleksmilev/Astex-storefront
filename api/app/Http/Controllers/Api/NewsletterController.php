<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SubscribeNewsletterRequest;
use App\Services\Newsletter\NewsletterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;

class NewsletterController extends Controller
{
    /** The note shown under the band; stored with the subscription as the consent text. */
    public const CONSENT_TEXT = 'С абонамента приемате политиката за поверителност.';

    public function __construct(private readonly NewsletterService $newsletter) {}

    public function store(SubscribeNewsletterRequest $request): JsonResponse
    {
        if (! $request->isBot()) {
            $this->newsletter->subscribe($request->string('email')->toString(), $request->ip(), self::CONSENT_TEXT);
        }

        return response()->json(['message' => 'Изпратихме ви имейл за потвърждение на абонамента.']);
    }

    public function confirm(string $token): RedirectResponse
    {
        return $this->result($this->newsletter->confirm($token) ? 'confirmed' : 'invalid');
    }

    public function unsubscribe(string $token): RedirectResponse
    {
        return $this->result($this->newsletter->unsubscribe($token) ? 'unsubscribed' : 'invalid');
    }

    private function result(string $status): RedirectResponse
    {
        return redirect()->away(rtrim((string) config('app.frontend_url'), '/').'/abonament?status='.$status);
    }
}
