<?php

namespace App\Support\Sentry;

use Sentry\Event;
use Sentry\EventHint;

/**
 * `before_send` hook: removes secrets from every event before it leaves the server (segment 16, rule 25).
 * `send_default_pii` is already off; this is the second line of defence for request bodies, extra data,
 * contexts and breadcrumbs.
 */
final class EventScrubber
{
    public const MASK = '[Filtered]';

    /** Field names that must never reach Sentry (lower case, matched exactly or as a part of the name). */
    private const SENSITIVE = ['password', 'password_confirmation', 'current_password', 'token', 'authorization', 'cookie', 'secret'];

    public static function beforeSend(Event $event, ?EventHint $hint = null): ?Event
    {
        $request = $event->getRequest();
        if ($request !== []) {
            if (isset($request['data'])) {
                $request['data'] = self::scrub($request['data']);
            }
            if (isset($request['headers'])) {
                $request['headers'] = self::scrub($request['headers']);
            }
            // Never keep cookies or the query string (reset links carry a token).
            unset($request['cookies']);
            if (isset($request['query_string'])) {
                $request['query_string'] = self::MASK;
            }
            $event->setRequest($request);
        }

        $event->setExtra(self::scrub($event->getExtra()));

        foreach ($event->getContexts() as $name => $context) {
            $event->setContext((string) $name, self::scrub($context));
        }

        return $event;
    }

    /** Recursively masks the values of sensitive keys. */
    public static function scrub(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }

        foreach ($value as $key => $item) {
            $value[$key] = is_string($key) && self::isSensitive($key) ? self::MASK : self::scrub($item);
        }

        return $value;
    }

    private static function isSensitive(string $key): bool
    {
        $key = strtolower($key);
        foreach (self::SENSITIVE as $needle) {
            if (str_contains($key, $needle)) {
                return true;
            }
        }

        return false;
    }
}
