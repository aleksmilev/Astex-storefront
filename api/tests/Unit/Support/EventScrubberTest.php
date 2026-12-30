<?php

namespace Tests\Unit\Support;

use App\Support\Sentry\EventScrubber;
use PHPUnit\Framework\TestCase;
use Sentry\Event;

class EventScrubberTest extends TestCase
{
    public function test_secrets_are_filtered_from_request_extra_and_contexts(): void
    {
        $event = Event::createEvent();
        $event->setRequest([
            'url' => 'https://astex.test/api/auth/login',
            'query_string' => 'token=abc',
            'cookies' => ['astex_session' => 'x'],
            'headers' => ['Authorization' => 'Bearer x', 'Accept' => 'application/json'],
            'data' => ['email' => 'a@b.bg', 'password' => 'secret', 'nested' => ['current_password' => 'p', 'ok' => 1]],
        ]);
        $event->setExtra(['token' => 't', 'order' => 5]);
        $event->setContext('job', ['password_confirmation' => 'p', 'queue' => 'default']);

        $out = EventScrubber::beforeSend($event);

        $request = $out->getRequest();
        $this->assertSame(EventScrubber::MASK, $request['data']['password']);
        $this->assertSame(EventScrubber::MASK, $request['data']['nested']['current_password']);
        $this->assertSame(1, $request['data']['nested']['ok']);
        $this->assertSame(EventScrubber::MASK, $request['headers']['Authorization']);
        $this->assertSame('application/json', $request['headers']['Accept']);
        $this->assertSame(EventScrubber::MASK, $request['query_string']);
        $this->assertArrayNotHasKey('cookies', $request);
        $this->assertSame(EventScrubber::MASK, $out->getExtra()['token']);
        $this->assertSame(5, $out->getExtra()['order']);
        $this->assertSame(EventScrubber::MASK, $out->getContexts()['job']['password_confirmation']);
        $this->assertSame('default', $out->getContexts()['job']['queue']);
    }
}
